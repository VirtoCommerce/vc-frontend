import autoprefixer from "autoprefixer";
import postcss from "postcss";
import { compileString } from "sass";
import { getThemeFiles, isThemeName } from "@/core/utilities/design/theme-folder";
import { checkThemeCss } from "./checks";
import { checkThemeFolder, hashSources } from "./folder";
import { inlineIcons } from "./icons";
import { createSourceLookup } from "./source-map";
import { applyTailwind } from "./tailwind";
import type { IThemeViolation } from "../builder-preview.protocol";
import type { IThemeCssChecks, LocateType } from "./checks";
import type { IThemeFolder } from "./folder";
import type { CssSyntaxError, Node } from "postcss";
import type { Exception, Importer } from "sass";

const SCHEME = "theme:/";
const SCHEME_PREFIX = /^theme:\/*/;
const ENTRY = `${SCHEME}__entry__.scss`;

// Without `grid` it reads `process.env`, which the browser does not have.
const prefixer = autoprefixer({ overrideBrowserslist: __SB_THEME_FACTS__.browsers, grid: false });

type LookupType = ReturnType<typeof createSourceLookup>;

export interface IThemeBuild {
  css: string;
  sourcesHash: string;
  /** What Site Builder refuses the theme for: the folder's, then the CSS's. */
  violations: IThemeViolation[];
  /** The bundled designs' style rules the CSS breaks; Site Builder takes it anyway. */
  hints: IThemeViolation[];
  error?: string;
  folder: IThemeFolder;
  /** The theme compiled and its CSS, empty or not, holds nothing Site Builder refuses: the preview may show it. */
  isSafe: boolean;
}

/** A theme's file by a Sass load: `x.scss`, `_x.scss`, `x/index.scss` or `x/_index.scss`. */
function findFile(path: string, files: Record<string, string>): string | undefined {
  const slash = path.lastIndexOf("/");
  const folder = path.slice(0, slash + 1);
  const name = path.slice(slash + 1);
  const candidates = path.endsWith(".scss")
    ? [path, `${folder}_${name}`]
    : [`${path}.scss`, `${folder}_${name}.scss`, `${path}/index.scss`, `${path}/_index.scss`];

  return candidates.find((candidate) => Object.hasOwn(files, candidate));
}

/** Loads only the theme's own files: `@/…`, packages and anything outside the folder are not found. */
function createImporter(files: Record<string, string>): Importer<"sync"> {
  return {
    canonicalize(url) {
      const found = url.startsWith(SCHEME) ? findFile(url.slice(SCHEME.length), files) : undefined;

      return found === undefined ? null : new URL(SCHEME + found);
    },
    load(url) {
      const path = url.pathname.slice(1);

      // Without its URL the source map names a file by a `data:` URL of its text.
      return Object.hasOwn(files, path) ? { contents: files[path], syntax: "scss", sourceMapUrl: url } : null;
    },
  };
}

function fileOf(source: string | undefined, files: Record<string, string>): string | undefined {
  const file = source?.replace(SCHEME_PREFIX, "");

  return file !== undefined && Object.hasOwn(files, file) ? file : undefined;
}

/** A compiled node's file and line in the theme's sources; the index file, line 0, when the map does not know it. */
function createLocate(lookup: LookupType, files: Record<string, string>, index: string): LocateType {
  return (node) => {
    let current: Node | undefined = node;

    while (current && current.type !== "root" && !current.source?.start) {
      current = current.parent;
    }

    const start = current?.type === "root" ? undefined : current?.source?.start;
    const position = start && lookup(start.line, start.column);
    const file = fileOf(position?.source, files);

    return position && file ? { file, line: position.line } : { file: index, line: 0 };
  };
}

function isSassException(error: unknown): error is Exception {
  return typeof error === "object" && error !== null && "sassMessage" in error && "span" in error;
}

function isCssSyntaxError(error: unknown): error is CssSyntaxError {
  return error instanceof Error && error.name === "CssSyntaxError";
}

function compileViolation(
  error: unknown,
  files: Record<string, string>,
  index: string,
  lookup: LookupType | undefined,
): IThemeViolation {
  const violation: IThemeViolation = {
    file: index,
    line: 0,
    rule: "compile",
    message: error instanceof Error ? error.message : String(error),
  };

  if (isSassException(error)) {
    const file = fileOf(error.span.url?.href, files);

    violation.message = error.sassMessage;

    if (file) {
      Object.assign(violation, { file, line: error.span.start.line + 1 });
    }
  } else if (isCssSyntaxError(error)) {
    const position = lookup && error.line && error.column ? lookup(error.line, error.column) : undefined;
    const file = fileOf(position?.source, files);

    violation.message = error.reason;

    if (position && file) {
      Object.assign(violation, { file, line: position.line });
    }
  }

  return violation;
}

/** The theme's stylesheet: its preset's styles, when it has them, and its design, both through `index.scss`'s loads. */
function entrySource(theme: string, files: Record<string, string>): string {
  const { presetStyles, index } = getThemeFiles(theme);
  const loads = [presetStyles, index]
    .filter((path) => Object.hasOwn(files, path))
    .map((path) => `@include meta.load-css("${path}");`);

  return ['@use "sass:meta";', ...loads].join("\n");
}

/**
 * Builds a theme folder as the storefront's build would: Sass, then Tailwind's `@apply` and functions, then
 * autoprefixer, the kit's icons inlined. A violation or hint names its source file and line where the build knows
 * them; one about a whole file is at line 0 of that file, and one with no known source at line 0 of the index file.
 */
export async function compileTheme(
  theme: string,
  files: Record<string, string>,
  assetsBaseUrl: string | undefined,
): Promise<IThemeBuild> {
  const { violations: folderViolations, folder } = checkThemeFolder(theme, files);
  const sourcesHash = await hashSources(files);
  const { index } = getThemeFiles(theme);
  const none: IThemeCssChecks = { violations: [], hints: [] };
  const emptyCss: IThemeViolation = { file: index, line: 0, rule: "css", message: "the theme writes no CSS" };
  const build = (css: string | undefined, { violations, hints }: IThemeCssChecks, error?: string): IThemeBuild => ({
    css: css ?? "",
    sourcesHash,
    violations: [...folderViolations, ...(css === "" ? [emptyCss] : []), ...violations],
    hints,
    folder,
    isSafe: css !== undefined && !violations.length,
    ...(error === undefined ? {} : { error }),
  });

  if (!isThemeName(theme) || !Object.hasOwn(files, index)) {
    return build(undefined, none);
  }

  let lookup: LookupType | undefined;

  try {
    const result = compileString(entrySource(theme, files), {
      url: new URL(ENTRY),
      importer: createImporter(files),
      sourceMap: true,
      charset: false,
      logger: { warn: () => undefined, debug: () => undefined },
    });

    lookup = createSourceLookup(result.sourceMap ?? { sources: [], mappings: "" });

    const parsed = postcss.parse(result.css);

    parsed.walkComments((comment) => {
      comment.remove();
    });
    applyTailwind(parsed);

    const root = postcss([prefixer]).process(parsed, { from: undefined }).root;

    await inlineIcons(root);

    const css = root.toString();
    const locate = createLocate(lookup, files, index);

    return build(css, checkThemeCss(root, css, { theme, paths: Object.keys(files), assetsBaseUrl, locate }));
  } catch (error) {
    const violation = compileViolation(error, files, index, lookup);

    return build(undefined, { ...none, violations: [violation] }, violation.message);
  }
}
