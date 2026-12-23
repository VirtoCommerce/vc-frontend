import { isRecord, isStringRecord } from "@/core/utilities";
import { getThemeFiles, isThemeFontUrl, isThemeName, THEME_FONTS_PREFIX } from "@/core/utilities/design/theme-folder";
import type { IThemeViolation } from "../builder-preview.protocol";
import type { IThemePalette, IThemeStyles } from "@/core/theme-snapshot";

const FILE_MAX_BYTES = 256 * 1024;
const FOLDER_MAX_BYTES = 2 * 1024 * 1024;
const BLOCK_FILE = /^[\w-]+\.scss$/;

export interface IThemeFolder {
  fonts: string[];
  preset: IThemePalette;
  /** `styles.json` as it is: the storefront applies only the fonts and tokens it knows. */
  styles?: IThemeStyles;
}

function violation(file: string, rule: string, message: string): IThemeViolation {
  return { file, line: 0, rule, message };
}

function isAllowedPath(path: string, theme: string): boolean {
  const { blocks, dark, ...fixed } = getThemeFiles(theme);

  if (Object.values(fixed).includes(path)) {
    return true;
  }

  return [blocks, dark].some((folder) => path.startsWith(folder) && BLOCK_FILE.test(path.slice(folder.length)));
}

function parseJson(text: string | undefined): unknown {
  if (text === undefined) {
    return undefined;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function readPalette(text: string | undefined): Record<string, string> | undefined {
  const value = parseJson(text);

  return isStringRecord(value) ? value : undefined;
}

function readFonts(file: string, text: string | undefined, violations: IThemeViolation[]): string[] {
  if (text === undefined) {
    return [];
  }

  const config = parseJson(text);
  const fonts: unknown = isRecord(config) ? (config.fonts ?? []) : undefined;

  if (!Array.isArray(fonts) || !fonts.every((font): font is string => typeof font === "string")) {
    violations.push(violation(file, "config", `${file} is { "fonts": [<stylesheet URL>, …] }`));
    return [];
  }

  return fonts.filter((font) => {
    const isAllowed = isThemeFontUrl(font);

    if (!isAllowed) {
      violations.push(
        violation(
          file,
          "font",
          `${font}: fonts come from ${THEME_FONTS_PREFIX} only; an asset library font goes in an @font-face`,
        ),
      );
    }

    return isAllowed;
  });
}

function readStyles(file: string, text: string | undefined, violations: IThemeViolation[]): IThemeStyles | undefined {
  if (text === undefined) {
    return undefined;
  }

  const styles = parseJson(text);

  if (!isRecord(styles)) {
    violations.push(violation(file, "styles", `${file} is { "fonts": […], "tokens": {…}, "shadow": … }`));
    return undefined;
  }

  return styles as IThemeStyles;
}

/** What the server refuses in a theme folder, its CSS aside: the name, paths, sizes, presets, fonts and styles. */
export function checkThemeFolder(
  theme: string,
  files: Record<string, string>,
): { violations: IThemeViolation[]; folder: IThemeFolder } {
  const violations: IThemeViolation[] = [];
  const names = getThemeFiles(theme);
  const encoder = new TextEncoder();
  let total = 0;

  if (!isThemeName(theme)) {
    violations.push(
      violation("", "name", `"${theme}": a theme's name is sb- and lowercase words joined by -, 40 characters at most`),
    );
  }

  for (const [path, text] of Object.entries(files)) {
    const size = encoder.encode(text).length;
    total += size;

    if (!isAllowedPath(path, theme)) {
      violations.push(violation(path, "path", `${path} is not a file of a theme folder`));
    }

    if (size > FILE_MAX_BYTES) {
      violations.push(violation(path, "size", `${path} is over 256 KB`));
    }
  }

  if (total > FOLDER_MAX_BYTES) {
    violations.push(violation("", "size", "the theme folder is over 2 MB"));
  }

  if (files[names.index] === undefined) {
    violations.push(violation(names.index, "path", `${names.index} is missing: the theme compiles from it`));
  }

  const light = readPalette(files[names.preset]);
  const dark = readPalette(files[names.darkPreset]);

  for (const file of [names.preset, names.darkPreset]) {
    if (!readPalette(files[file])) {
      violations.push(violation(file, "preset", `${file} is missing or not a JSON object of strings`));
    }
  }

  const fonts = readFonts(names.config, files[names.config], violations);
  const styles = readStyles(names.styles, files[names.styles], violations);

  return { violations, folder: { fonts, preset: { light: light ?? {}, dark }, styles } };
}

/** SHA-256 of every file, by path in UTF-16 order: `path \0 content \0`, as Site Builder hashes them. */
export async function hashSources(files: Record<string, string>): Promise<string> {
  const text = Object.keys(files)
    .sort((a, b) => (a < b ? -1 : 1))
    .map((path) => `${path}\u0000${files[path]}\u0000`)
    .join("");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));

  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
