import { isRecord } from "@/core/utilities";
import {
  DRAFT_MARKER,
  getThemeFiles,
  isThemeFontUrl,
  isThemeName,
  THEME_FONTS_PREFIX,
} from "@/core/utilities/design/theme-folder";
import type { IThemeViolation } from "../builder-preview.protocol";
import type { IThemePalette, IThemeStyles } from "@/core/theme-snapshot";

const FILE_MAX_BYTES = 256 * 1024;
const FOLDER_MAX_BYTES = 2 * 1024 * 1024;
const BLOCK_FILE = /^_?[a-z0-9]+(?:[-_][a-z0-9]+)*\.scss$/;
/** With the `u` flag, only a surrogate without its pair, which UTF-8 cannot hold. */
const LONE_SURROGATE = /\p{Surrogate}/u;
const BOM = "\uFEFF";
const TOMBSTONE_KEY = "$deleted";
const TOMBSTONE_MAX_LENGTH = 64;

const TOKEN_NAME = /^[a-z0-9_]+$/;
const SPACE = String.raw`[ \t\n\r\f]`;
const NUMBER = String.raw`[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:e[+-]?[0-9]+)?`;
const CHANNEL = `${NUMBER}%?`;
const HUE = `${NUMBER}(?:deg|grad|rad|turn)?`;

/** `name(first, channel, channel[, alpha])`, or the same with spaces and `/`. */
function colorFunction(name: string, first: string): string {
  const comma = `${SPACE}*,${SPACE}*`;
  const withCommas = `${first}${comma}${CHANNEL}${comma}${CHANNEL}(?:${comma}${CHANNEL})?`;
  const withSpaces = `${first}${SPACE}+${CHANNEL}${SPACE}+${CHANNEL}(?:${SPACE}*/${SPACE}*${CHANNEL})?`;

  return String.raw`${name}\(${SPACE}*(?:${withCommas}|${withSpaces})${SPACE}*\)`;
}

/** The colours Site Builder takes in a preset. */
const COLOR = new RegExp(
  `^(?:#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|${colorFunction("rgba?", CHANNEL)}|${colorFunction("hsla?", HUE)})$`,
  "i",
);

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

  return [blocks, dark].some((folder) => {
    const file = path.startsWith(folder) ? path.slice(folder.length) : "";

    return BLOCK_FILE.test(file) && !file.includes(DRAFT_MARKER);
  });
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

/** The preset's colours; what is not one is reported and left out, as in the published snapshot. */
function readPalette(file: string, text: string | undefined, violations: IThemeViolation[]): Record<string, string> {
  const value = parseJson(text);

  if (!isRecord(value)) {
    violations.push(violation(file, "preset", `${file} is missing or not a JSON object`));
    return {};
  }

  const colors: Record<string, string> = {};

  for (const [name, color] of Object.entries(value)) {
    if (TOKEN_NAME.test(name) && typeof color === "string" && COLOR.test(color)) {
      colors[name] = color;
    } else {
      violations.push(
        violation(file, "preset", `"${name}": a token is lowercase letters, digits and _, its value a CSS colour`),
      );
    }
  }

  return colors;
}

/** What Site Builder's storage keeps in place of a deleted file. */
function isTombstone(text: string): boolean {
  const value = text.length <= TOMBSTONE_MAX_LENGTH ? parseJson(text) : undefined;

  return isRecord(value) && Object.keys(value).length === 1 && value[TOMBSTONE_KEY] === true;
}

function checkContent(path: string, text: string, size: number): IThemeViolation[] {
  if (LONE_SURROGATE.test(text)) {
    return [violation(path, "content", `${path} is not UTF-8 text`)];
  }

  const violations: IThemeViolation[] = [];

  if (text.startsWith(BOM) || text.includes("\0")) {
    violations.push(violation(path, "content", `${path} starts with a byte order mark or holds a NUL character`));
  }

  if (isTombstone(text)) {
    violations.push(violation(path, "content", `${path} holds the mark of a deleted file, not a file's content`));
  }

  if (size > FILE_MAX_BYTES) {
    violations.push(violation(path, "size", `${path} is over 256 KB`));
  }

  return violations;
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

  return styles;
}

/**
 * What the server refuses in a theme folder, its CSS aside: the name, paths, text, sizes, presets and fonts. Of
 * `styles.json` only that it is an object: its fonts, tokens and shadow are checked by the server alone.
 */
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
      violation(
        "",
        "name",
        `"${theme}": a theme's name is sb- and lowercase words joined by -, 40 characters at most, without -draft`,
      ),
    );
  }

  for (const [path, text] of Object.entries(files)) {
    if (!isAllowedPath(path, theme)) {
      violations.push(violation(path, "path", `${path} is not a file of a theme folder`));
      continue;
    }

    const size = encoder.encode(text).length;
    total += size;
    violations.push(...checkContent(path, text, size));
  }

  if (total > FOLDER_MAX_BYTES) {
    violations.push(violation("", "size", "the theme folder is over 2 MB"));
  }

  if (files[names.index] === undefined) {
    violations.push(violation(names.index, "path", `${names.index} is missing: the theme compiles from it`));
  }

  const light = readPalette(names.preset, files[names.preset], violations);
  const dark = readPalette(names.darkPreset, files[names.darkPreset], violations);
  const fonts = readFonts(names.config, files[names.config], violations);
  const styles = readStyles(names.styles, files[names.styles], violations);

  return { violations, folder: { fonts, preset: { light, dark }, styles } };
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
