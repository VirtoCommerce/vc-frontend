import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import postcss from "postcss";
import postcssScss from "postcss-scss";
import { compileString } from "sass";
import tailwindcss from "tailwindcss";
import loadConfig from "tailwindcss/loadConfig.js";
import resolveConfig from "tailwindcss/resolveConfig.js";
import {
  checkBlockSelector,
  checkColorValue,
  checkForeignBlocks,
  checkPresetSelector,
  checkTokensSelector,
  colorProblem,
  dropShadowSteps,
  hasCompoundBeforePrefix,
  isCustomProperty,
  isOwnToken,
  isRootSelector,
  stripPrefix,
  unescapeIdent,
} from "../client-app/core/utilities/design/rules.js";
import { collectBlocks, definedBlocks, sourceBlocks } from "./design-blocks.js";
import type { FileKindType, IColorPlace } from "../client-app/core/utilities/design/rules.js";
import type { Dirent } from "node:fs";
import type { AtRule, ChildNode, Container, CssSyntaxError, Declaration, Root, Rule } from "postcss";
import type { Exception, Importer } from "sass";

// The rules are in client-app/assets/styles/README.md; `yarn lint` does not parse SCSS, so this runs in CI.

export { checkBlockSelector, checkColorValue, checkForeignBlocks, checkPresetSelector, checkTokensSelector };
export { definedBlocks, sourceBlocks };

export interface ICheckOptions {
  /** The blocks the stylesheets and components define, from `sourceBlocks`. */
  blocks: Set<string>;
  /** The semantic colours (`--link-color` …) a colour may read, from `colorSemantics`. */
  semantics: ReadonlySet<string>;
}

export interface IDesignCheckOptions extends ICheckOptions {
  designsDir: string;
  /** Where ui-kit keeps the design files of its own blocks: `<kitDesignsDir>/<design>/{blocks,dark}/`. */
  kitDesignsDir: string;
  /** How a design's `index.scss` loads that folder: `@/ui-kit/styles/designs`. */
  kitDesignsRef: string;
  /** The blocks ui-kit defines: their design files go in the ui-kit folder, every other block's in the design's. */
  kitBlocks: Set<string>;
}

export interface IPresetCheckOptions extends ICheckOptions {
  presetsDir: string;
  /** ui-kit's stock presets: a stylesheet here may add to one of them instead of sitting next to its own JSON. */
  stockPresetsDir?: string;
}

export interface IDesignCheckResult {
  errors: string[];
  designCount: number;
  /** The `.scss` files checked. */
  fileCount: number;
}

export interface IPresetCheckResult {
  errors: string[];
  /** The preset stylesheets checked. */
  fileCount: number;
}

/** Whose blocks a file styles: ui-kit's, from the ui-kit folder, or the app's, from the design's own. */
type OwnerType = "kit" | "app";

interface ICheckedFileType {
  file: string;
  kind: FileKindType;
  owner: OwnerType;
  /**
   * Which design sublayer its rules ship in: `vc.design.kit` for a ui-kit block, `vc.design.app` for an app block.
   * Differs from `owner` only for a ui-kit block's file in the folder of a design ui-kit has no folder for.
   */
  layer: OwnerType;
  /** How the `index.scss` that loads the file names it: the design's, or ui-kit's for its own files. */
  ref: string;
  keys: Set<string>;
}

/** A design file to check, before its rules are keyed. */
type SourceType = Omit<ICheckedFileType, "keys">;

interface IDesignFiles {
  tokens?: string;
  index?: string;
  blocks: string[];
  dark: string[];
}

type ReportType = (node: ChildNode, message: string) => void;

const DESIGN_NAME = /^[a-z][a-z0-9-]*$/;
const CLASSIC = "classic";
const KIT_LAYOUT = new Map([
  ["_tokens.scss", "file"],
  ["index.scss", "file"],
  ["blocks", "folder"],
  ["dark", "folder"],
]);
const LAYOUT = new Map([["design.ts", "file"], ...KIT_LAYOUT]);
const DESIGN_ATTRIBUTE = /data-design\s*=\s*["']?([\w-]+)/g;
const COLORS_FILE = "client-app/assets/styles/_colors.scss";
const PRESET_LAYER = "@layer vc.preset";
const LOAD_CSS = /load-css\(\s*(?:\$url\s*:\s*)?["']([^"']+)["']/g;

/** At-rules a design file may emit; any other one, `@layer` or `@keyframes`, ships CSS out of its place. */
const ALLOWED_AT_RULES = new Set(["media", "supports", "container", "starting-style"]);
const OS_COLOR_SCHEME = /prefers-color-scheme/i;
/** The query Tailwind's `dark:` writes, as `darkMode` stays `media`. */
const DARK_VARIANT_QUERY = "(prefers-color-scheme: dark)";

const require = createRequire(import.meta.url);
// The build's print-only test (postcss.sfc-layers.cjs), so both read the same queries as print.
const { isPrintOnly } = require("../postcss.sfc-layers.cjs") as { isPrintOnly: (node: ChildNode) => boolean };

// `tailwind.config.ts` sets `module.exports`, so it is loaded the way Tailwind loads it, not imported.
const tailwindConfig = loadConfig(fileURLToPath(new URL("../tailwind.config.ts", import.meta.url)));
const tailwind = tailwindcss({ ...tailwindConfig, content: [{ raw: "" }] });
const { dropShadow } = resolveConfig(tailwindConfig).theme as { dropShadow: Record<string, string | string[]> };
const DROP_SHADOW_STEPS = dropShadowSteps(dropShadow);

/** The files Sass may load for `target`: the file or its partial, and without an extension also an index. */
function loadCandidates(target: string): string[] {
  const dir = path.dirname(target);
  const base = path.basename(target);

  if (/\.(scss|sass|css)$/.test(target)) {
    return [target, path.join(dir, `_${base}`)];
  }

  return ["scss", "sass", "css"].flatMap((extension) => [
    `${target}.${extension}`,
    path.join(dir, `_${base}.${extension}`),
    path.join(target, `index.${extension}`),
    path.join(target, `_index.${extension}`),
  ]);
}

function designImporter(designDirs: string[]): Importer<"sync"> {
  const designRoots = designDirs.filter((dir) => existsSync(dir)).map((dir) => realpathSync(dir) + path.sep);

  return {
    canonicalize(url) {
      if (!url.startsWith("file:") && !url.startsWith("@/")) {
        return null;
      }

      const target = url.startsWith("@/") ? path.resolve("client-app", url.slice(2)) : fileURLToPath(url);
      const found = loadCandidates(target).filter((candidate) => existsSync(candidate));

      // Sass then tries the URL as written, which is how `@/…` arrives.
      if (!found.length) {
        return null;
      }

      if (found.length > 1) {
        throw new Error(`${url} matches ${found.length} files`);
      }

      const real = realpathSync(found[0]);

      if (!(designRoots.some((root) => real.startsWith(root)) && real.endsWith(".scss"))) {
        throw new Error(
          `${path.relative(".", real)} is not a .scss file in ${designDirs.join(" or ")}, so this check does not read it`,
        );
      }

      return pathToFileURL(real);
    },
    load(url) {
      // Without `sourceMapUrl` the source map names the file by a `data:` URL of its text.
      return { contents: readFileSync(fileURLToPath(url), "utf-8"), syntax: "scss", sourceMapUrl: url };
    },
  };
}

async function compileDesignFile(file: string, designDirs: string[]): Promise<Root> {
  const importer = designImporter(designDirs);
  const { css, sourceMap } = compileString(readFileSync(file, "utf-8"), {
    url: pathToFileURL(realpathSync(file)),
    importer,
    importers: [importer],
    sourceMap: true,
    charset: false,
    logger: { warn: () => undefined, debug: () => undefined },
  });
  const result = await postcss([tailwind]).process(css, {
    from: file,
    map: { prev: JSON.stringify(sourceMap), inline: false, annotation: false },
  });

  return result.root;
}

async function compileOrReport(file: string, designDirs: string[], errors: string[]): Promise<Root | undefined> {
  try {
    return await compileDesignFile(file, designDirs);
  } catch (error) {
    if (error instanceof Error && error.name === "CssSyntaxError") {
      const { file: source, line, reason } = error as CssSyntaxError;
      const at = source ? `${path.relative(".", source)}:${line}` : file;

      errors.push(`${at}  ${reason}`);
    } else {
      const { sassMessage, span } = error as Exception;
      const at = span?.url ? `${path.relative(".", fileURLToPath(span.url))}:${span.start.line + 1}` : file;

      errors.push(`${at}  ${sassMessage ?? (error as Error).message}`);
    }

    return undefined;
  }
}

function origin(node: ChildNode): { file: string; line: number } | undefined {
  const start = node.source?.start;
  const position = start && node.source?.input.origin(start.line, start.column);

  return position && position.file ? { file: position.file, line: position.line } : undefined;
}

function where(node: ChildNode, fallback: string): string {
  const at = origin(node);

  return at ? `${path.relative(".", at.file)}:${at.line}` : fallback;
}

/** The semantic colours `_colors.scss` derives from the preset's keys, `--link-color` and the like. */
export function colorSemantics(file = COLORS_FILE): Set<string> {
  const names = new Set<string>();

  if (existsSync(file)) {
    postcssScss.parse(readFileSync(file, "utf-8")).walkDecls((node) => {
      if (isCustomProperty(node.prop)) {
        names.add(unescapeIdent(node.prop));
      }
    });
  }

  return names;
}

/** The at-rules around a rule, outermost first: `@layer vc.design > @media (width >= 1px)`. */
function wrappers(rule: Rule): string {
  const list: string[] = [];

  for (let parent = rule.parent; parent && parent.type !== "root"; parent = parent.parent) {
    if (parent.type === "atrule") {
      list.unshift(`@${parent.name} ${parent.params}`);
    }
  }

  return list.join(" > ");
}

function ruleKey(selectors: string[], declarations: Declaration[]): string {
  const text = declarations.map((node) => `${node.important ? "important " : ""}${node.prop}:${node.value}`);

  return `${selectors.join(",")}{${text.join(";")}}`;
}

/** Tailwind merges adjacent rules with one selector, so one rule of `index.scss` can hold two files' declarations. */
function declarationsByFile(rule: Rule): Map<string | undefined, Declaration[]> {
  const groups = new Map<string | undefined, Declaration[]>();

  for (const node of rule.nodes) {
    if (node.type === "decl") {
      const file = origin(node)?.file;

      groups.set(file, [...(groups.get(file) ?? []), node]);
    }
  }

  return groups;
}

/**
 * Reports an `@media` on the OS colour scheme (`@apply dark:…` writes one) or a print-only one (`print:`):
 * the storefront's dark mode is `html.dark`, and print rules sit in `vc.print`, above every design and preset.
 * `places` says where the file's dark-mode rules and the rest go.
 */
function reportMedia(node: ChildNode, report: ReportType, owner: string, places: string): void {
  if (node.type !== "atrule" || node.name !== "media") {
    return;
  }

  if (OS_COLOR_SCHEME.test(node.params)) {
    const source = node.params === DARK_VARIANT_QUERY ? " (`dark:` writes it)" : "";

    report(
      node,
      `@media ${node.params} follows the OS theme, not the storefront's dark mode${source}; drop it: ${places}`,
    );
  } else if (isPrintOnly(node)) {
    report(
      node,
      `@media ${node.params}: ${owner} holds no print rules (\`print:\` writes them); they go in vc.print: a kit block's in client-app/ui-kit/styles/print/, an app block's in its component's own @media print`,
    );
  }
}

/** An at-rule a file may not hold is reported once, and what is inside it is not read. */
function shippedNodes(
  container: Container,
  isAllowed: (atRule: AtRule) => boolean,
  report: ReportType,
  owner = "a design file",
): ChildNode[] {
  const nodes: ChildNode[] = [];

  container.each((node) => {
    if (node.type === "atrule" && !isAllowed(node)) {
      report(node, `@${node.name} is not allowed in ${owner}`);
      return;
    }

    nodes.push(node);

    if ((node.type === "atrule" || node.type === "rule") && node.nodes) {
      nodes.push(...shippedNodes(node, isAllowed, report, owner));
    }
  });

  return nodes;
}

function layerOf(kind: FileKindType, layer: OwnerType): string {
  return kind === "tokens" ? "@layer theme" : `@layer vc.design.${layer}`;
}

function placeOf({ kind, layer: sublayer }: ICheckedFileType, design: string): string {
  const layer = layerOf(kind, sublayer);

  if (kind === "tokens") {
    return layer;
  }

  return `${layer} > html${kind === "dark" ? ".dark" : ""}[data-design="${design}"]`;
}

function shippedKey(
  rule: Rule,
  declarations: Declaration[],
  { kind, layer }: ICheckedFileType,
  design: string,
  keepCombinator = false,
): string | undefined {
  const outer = layerOf(kind, layer);
  const actual = wrappers(rule);

  if (actual !== outer && !actual.startsWith(`${outer} > `)) {
    return undefined;
  }

  // Below the outer layer a rule keeps its own at-rules.
  const own = actual.slice(outer.length + 3);
  const selectors =
    kind === "tokens"
      ? rule.selectors
      : rule.selectors.map((selector) => stripPrefix(selector, kind, design, keepCombinator));

  return selectors.every((selector) => selector !== undefined)
    ? `${own}|${ruleKey(selectors, declarations)}`
    : undefined;
}

/** The reported declarations of one source line: one `@apply` writes several. */
interface IColorLine {
  index: number;
  props: Set<string>;
  problem: string;
}

/**
 * The app block whose own tokens a design file sets: a block or dark file's in the `vc.design.app` sublayer, named
 * after it. `_tokens.scss` and a ui-kit block's files have none.
 */
function ownBlockOf({ file, kind, layer }: SourceType): string | undefined {
  return kind === "tokens" || layer !== "app" ? undefined : path.basename(file, ".scss");
}

/**
 * Where a design file's declarations stand. ui-kit's `_tokens.scss` writes on `html`, where every component would
 * inherit a private variable.
 */
function colorPlaceOf(source: SourceType): IColorPlace {
  return { noPrivate: source.owner === "kit" && source.kind === "tokens", ownBlock: ownBlockOf(source) };
}

/** A declared property comes before Tailwind's `--tw-*` companions: `background-color, --tw-bg-opacity`. */
function colorMessage({ props, problem }: IColorLine): string {
  const names = [...props].sort((a, b) => Number(isCustomProperty(a)) - Number(isCustomProperty(b)));

  return `${names.join(", ")}: ${problem}`;
}

/** Reports a line's declarations once, under the first problem found on it. */
function colorReporter(errors: string[], file: string): (node: Declaration, problem: string) => void {
  const colorLines = new Map<string, IColorLine>();

  return (node, problem) => {
    const at = where(node, file);
    const line = colorLines.get(at) ?? { index: errors.push("") - 1, props: new Set<string>(), problem };

    line.props.add(node.prop);
    colorLines.set(at, line);
    errors[line.index] = `${at}  ${colorMessage(line)}`;
  };
}

function checkCompiledFile(
  css: Root,
  source: SourceType,
  design: string,
  blocks: Set<string>,
  semantics: ReadonlySet<string>,
): { errors: string[]; keys: Set<string> } {
  const { file, kind } = source;
  const place = colorPlaceOf(source);
  const errors: string[] = [];
  const keys = new Set<string>();
  const report: ReportType = (node, message) => errors.push(`${where(node, file)}  ${message}`);
  const block = path.basename(file, ".scss");
  const real = realpathSync(file);
  const selectorProblem = (selector: string) =>
    kind === "tokens"
      ? checkTokensSelector(selector, design)
      : (checkBlockSelector(selector, block, kind) ?? checkForeignBlocks(selector, block, blocks));
  const reportAll = (node: ChildNode, problems: (string | null | undefined)[]) => {
    for (const problem of problems) {
      if (problem) {
        report(node, problem);
      }
    }
  };
  const reportColor = colorReporter(errors, file);
  const places =
    kind === "tokens"
      ? `dark-mode tokens go on html.dark[data-design="${design}"], the rest on html[data-design="${design}"]`
      : `dark-mode rules go in dark/${block}.scss, the rest in blocks/${block}.scss`;

  for (const node of shippedNodes(css, (atRule) => ALLOWED_AT_RULES.has(atRule.name), report)) {
    reportMedia(node, report, "a design file", places);

    if (node.type === "rule") {
      reportAll(node, node.selectors.map(selectorProblem));

      const own = declarationsByFile(node).get(real);

      if (own) {
        keys.add(`${wrappers(node)}|${ruleKey(node.selectors, own)}`);
      }
    } else if (node.type === "decl" && kind === "tokens" && !isCustomProperty(node.prop)) {
      report(node, `${node.prop}: _tokens.scss sets custom properties only`);
    } else if (node.type === "decl") {
      const problem = colorProblem(node, semantics, place, DROP_SHADOW_STEPS);

      if (problem) {
        reportColor(node, problem);
      }
    }
  }

  return { errors, keys };
}

function isIndexAtRule(atRule: AtRule): boolean {
  return (
    ALLOWED_AT_RULES.has(atRule.name) || (atRule.name === "layer" && atRule.parent?.type === "root" && !!atRule.nodes)
  );
}

/** `index.scss` without its comments, each replaced by spaces, so a commented-out load is no load and lines stay put. */
function uncommented(file: string): string {
  return readFileSync(file, "utf-8").replaceAll(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (comment) =>
    comment.replaceAll(/[^\n]/g, " "),
  );
}

/** The 1-based line of `index` in `text`. */
function lineAt(text: string, index = 0): number {
  return text.slice(0, index).split("\n").length;
}

/** Where `index.scss` loads `ref`, found in its text as `checkDesignName` finds `data-design`. */
function loadLine(indexFile: string, ref: string): string {
  const text = uncommented(indexFile);
  const match = [...text.matchAll(LOAD_CSS)].find((load) => load[1].replace(/\.scss$/, "") === ref);

  return match ? `${indexFile}:${lineAt(text, match.index)}` : indexFile;
}

/** Each rule `index.scss` ships stands in its file's place, and every rule of every checked file ships. */
function checkWiring(
  index: Root,
  indexFiles: Record<OwnerType, string>,
  design: string,
  checked: ICheckedFileType[],
  skipUnloadedKit: boolean,
): string[] {
  const indexFile = indexFiles.app;
  const errors: string[] = [];
  const report: ReportType = (node, message) => errors.push(`${where(node, indexFile)}  ${message}`);
  const byFile = new Map(checked.map((source) => [realpathSync(source.file), source]));
  const shipped = new Map(checked.map((source) => [source, new Set<string>()]));
  const misplaced = new Set<ICheckedFileType>();
  const reported = new Set<ICheckedFileType>();

  const ship = (rule: Rule, file: string | undefined, declarations: Declaration[]) => {
    const source = file === undefined ? undefined : byFile.get(file);
    const key = source && shippedKey(rule, declarations, source, design);
    const outside = (misplacedSource: ICheckedFileType) =>
      `"${rule.selector}" ships outside ${placeOf(misplacedSource, design)}, where index.scss loads ${misplacedSource.ref}`;

    if (!source) {
      report(declarations[0], `"${rule.selector}": index.scss holds no rules of its own; put them in a block file`);
    } else if (key !== undefined && source.keys.has(key)) {
      shipped.get(source)!.add(key);
    } else if (rule.selectors.some((selector) => hasCompoundBeforePrefix(selector, design))) {
      reported.add(source);
      report(
        declarations[0],
        `"${rule.selector}": a variant that styles an ancestor or sibling (group-*, peer-*) puts a selector before html[data-design] and never matches; write the rule out`,
      );
    } else if (source.keys.has(shippedKey(rule, declarations, source, design, true) ?? "")) {
      // index.scss put the file in its place; the file's own selector starts with `>`, `+` or `~`.
      reported.add(source);
      report(declarations[0], outside(source));
    } else if (!misplaced.has(source)) {
      misplaced.add(source);
      reported.add(source);
      errors.push(`${loadLine(indexFiles[source.owner], source.ref)}  ${outside(source)}`);
    }
  };

  for (const node of shippedNodes(index, isIndexAtRule, report)) {
    if (node.type === "rule") {
      for (const [file, declarations] of declarationsByFile(node)) {
        ship(node, file, declarations);
      }
    }
  }

  for (const source of checked) {
    const loaded = shipped.get(source)!;

    // A file with a rule reported above is loaded, only not in its place.
    if (
      !reported.has(source) &&
      !(skipUnloadedKit && source.owner === "kit") &&
      [...source.keys].some((key) => !loaded.has(key))
    ) {
      const place = placeOf(source, design);

      errors.push(
        `${source.file}  ${source.owner === "kit" ? "ui-kit's index.scss" : "index.scss"} does not load it: add @include meta.load-css("${source.ref}"); inside ${place}`,
      );
    }
  }

  return errors;
}

/** A hidden entry (`.DS_Store`, `.gitkeep`) is the system's or git's, not part of the design. */
function entriesOf(dir: string): Dirent[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith("."))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function blockFiles(dir: string, errors: string[]): string[] {
  const files: string[] = [];

  for (const entry of entriesOf(dir)) {
    const file = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      errors.push(`${file}  blocks/ and dark/ hold files directly, named after their block`);
    } else if (entry.name.endsWith(".scss")) {
      files.push(file);
    } else {
      errors.push(`${file}  blocks/ and dark/ hold only .scss files, named after their block`);
    }
  }

  return files;
}

function layoutOf(
  dir: string,
  errors: string[],
  layout = LAYOUT,
  label = "a design folder (design.ts, _tokens.scss, index.scss, blocks/, dark/)",
): IDesignFiles {
  const files: IDesignFiles = { blocks: [], dark: [] };

  for (const entry of entriesOf(dir)) {
    const at = path.join(dir, entry.name);

    if (layout.get(entry.name) !== (entry.isDirectory() ? "folder" : "file")) {
      errors.push(`${at}  is not part of ${label}`);
    } else if (entry.name === "_tokens.scss") {
      files.tokens = at;
    } else if (entry.name === "index.scss") {
      files.index = at;
    } else if (entry.name === "blocks" || entry.name === "dark") {
      files[entry.name] = blockFiles(at, errors);
    }
  }

  return files;
}

/**
 * A ui-kit design folder holds only how the kit looks in the design: its own `index.scss`, which the design's
 * loads as is, token values and its own blocks' files.
 */
function kitLayoutOf(dir: string, errors: string[]): IDesignFiles {
  return existsSync(dir)
    ? layoutOf(dir, errors, KIT_LAYOUT, "a ui-kit design folder (index.scss, _tokens.scss, blocks/, dark/)")
    : { blocks: [], dark: [] };
}

function checkDesignName(file: string, design: string): string[] {
  const text = readFileSync(file, "utf-8");

  return [...text.matchAll(DESIGN_ATTRIBUTE)]
    .filter((match) => match[1] !== design)
    .map((match) => {
      const line = lineAt(text, match.index);

      return `${file}:${line}  data-design="${match[1]}" must be "${design}", the folder name`;
    });
}

/** `index.scss` loads ui-kit's part of the design as a whole, so a file the kit adds needs no edit there. */
function kitLoadErrors(indexFile: string, kitRef: string, hasKitIndex: boolean): string[] {
  const text = uncommented(indexFile);
  const loads = [...text.matchAll(LOAD_CSS)];
  const errors = loads
    .filter((load) => load[1].startsWith(`${kitRef}/`))
    .map((load) => {
      const line = lineAt(text, load.index);

      return `${indexFile}:${line}  loads ${load[1]} itself: load ui-kit's part as a whole, @include meta.load-css("${kitRef}");`;
    });

  if (hasKitIndex && !loads.some((load) => load[1] === kitRef)) {
    errors.push(`${indexFile}  does not load ui-kit's part: add @include meta.load-css("${kitRef}");`);
  }

  return errors;
}

/**
 * The file names a block of a component. In a design ui-kit has a folder for (soft), it sits in that folder
 * exactly when it is a ui-kit block. A design ui-kit has no folder for (a fork's own) keeps every block's files
 * in its own folder: the ui-kit package never holds a fork's files.
 */
function blockFileErrors(
  file: string,
  kind: "blocks" | "dark",
  [dir, kitDir]: string[],
  { blocks, kitBlocks }: IDesignCheckOptions,
  hasKitFolder: boolean,
): string[] {
  const block = path.basename(file, ".scss");
  const isKitBlock = kitBlocks.has(block);

  if (!blocks.has(block)) {
    return [`${file}  .${block} is not a block of any component`];
  }

  if (!hasKitFolder || isKitBlock === file.startsWith(kitDir + path.sep)) {
    return [];
  }

  return [
    `${file}  .${block} is ${isKitBlock ? "a" : "not a"} ui-kit block: its design file goes in ${path.join(isKitBlock ? kitDir : dir, kind)}/`,
  ];
}

const NO_SEMANTICS: ReadonlySet<string> = new Set();

// ui-kit renders without the app, so its design files read no app colour.
function semanticsFor(owner: OwnerType, semantics: ReadonlySet<string>): ReadonlySet<string> {
  return owner === "kit" ? NO_SEMANTICS : semantics;
}

/**
 * The app blocks' own tokens the design's app block and dark files set, each in its block's own file, where its value
 * passes the colour rules: so the design's app files read them as they read a `_colors.scss` semantic.
 */
function ownTokens(sources: SourceType[], compiled: { css: Root | undefined }[]): Set<string> {
  const names = new Set<string>();

  for (const [position, source] of sources.entries()) {
    const block = ownBlockOf(source);

    compiled[position].css?.walkDecls((node) => {
      const name = unescapeIdent(node.prop);

      if (isOwnToken(name, block)) {
        names.add(name);
      }
    });
  }

  return names;
}

/** The folders a design file may load from: ui-kit's own only, since the package ships without the app. */
function rootsOf(owner: OwnerType, dir: string, kitDir: string): string[] {
  return owner === "kit" ? [kitDir] : [dir, kitDir];
}

/** ui-kit's index.scss compiles only inside the design's, so it is compiled alone too, with ui-kit's folder only. */
async function kitIndexErrors(kitIndex: string | undefined, kitDir: string): Promise<string[]> {
  const errors: string[] = [];

  if (kitIndex) {
    await compileOrReport(kitIndex, [kitDir], errors);
  }

  return errors;
}

async function checkFolder(dir: string, options: IDesignCheckOptions, errors: string[]): Promise<number> {
  const { blocks, semantics } = options;
  const design = path.basename(dir);
  const kitDir = path.join(options.kitDesignsDir, design);
  const kitRef = `${options.kitDesignsRef}/${design}`;

  if (!DESIGN_NAME.test(design) || design === CLASSIC) {
    errors.push(
      `${dir}  a design folder is named in lower case (a-z, 0-9, -), starts with a letter and is not "${CLASSIC}"`,
    );
  }

  const files = layoutOf(dir, errors);
  const hasKitFolder = existsSync(kitDir);
  const kitFiles = kitLayoutOf(kitDir, errors);

  for (const file of [files.index, files.tokens, kitFiles.index, kitFiles.tokens]) {
    if (file) {
      errors.push(...checkDesignName(file, design));
    }
  }

  // A ui-kit block's file in the design's own folder (a fork's design) still ships in the kit's sublayer.
  const layerOfBlock = (file: string, owner: OwnerType): OwnerType =>
    owner === "kit" || (!hasKitFolder && options.kitBlocks.has(path.basename(file, ".scss"))) ? "kit" : "app";
  const sourcesOf = ({ tokens, blocks: blockList, dark }: IDesignFiles, owner: OwnerType) => [
    ...(tokens ? [{ file: tokens, kind: "tokens" as const, owner, layer: owner, ref: "tokens" }] : []),
    ...blockList.map((file) => ({
      file,
      kind: "blocks" as const,
      owner,
      layer: layerOfBlock(file, owner),
      ref: `blocks/${path.basename(file, ".scss")}`,
    })),
    ...dark.map((file) => ({
      file,
      kind: "dark" as const,
      owner,
      layer: layerOfBlock(file, owner),
      ref: `dark/${path.basename(file, ".scss")}`,
    })),
  ];
  const sources = [...sourcesOf(files, "app"), ...sourcesOf(kitFiles, "kit")];
  const kitIndexCount = kitFiles.index ? 1 : 0;
  const checked: ICheckedFileType[] = [];

  const compiled = await Promise.all(
    sources.map(async (source) => {
      const compileErrors: string[] = [];
      const css = await compileOrReport(source.file, rootsOf(source.owner, dir, kitDir), compileErrors);

      return { css, compileErrors };
    }),
  );
  const reads = new Set([...semantics, ...ownTokens(sources, compiled)]);

  for (const [position, source] of sources.entries()) {
    const { css, compileErrors } = compiled[position];

    if (source.kind !== "tokens") {
      errors.push(...blockFileErrors(source.file, source.kind, [dir, kitDir], options, hasKitFolder));
    }

    errors.push(...compileErrors);

    if (css) {
      const result = checkCompiledFile(css, source, design, blocks, semanticsFor(source.owner, reads));

      errors.push(...result.errors);
      checked.push({ ...source, keys: result.keys });
    }
  }

  if (sources.some((source) => source.owner === "kit") && !kitFiles.index) {
    errors.push(
      `${path.join(kitDir, "index.scss")} is missing; ui-kit loads its own design files, and the design's index.scss loads it as @include meta.load-css("${kitRef}");`,
    );
  }

  errors.push(...(await kitIndexErrors(kitFiles.index, kitDir)));

  if (!files.index) {
    errors.push(`${path.join(dir, "index.scss")} is missing; a design ships only what its index.scss loads`);

    return sources.length + kitIndexCount;
  }

  const kitErrors = kitLoadErrors(files.index, kitRef, !!kitFiles.index);

  errors.push(...kitErrors);

  const index = await compileOrReport(files.index, [dir, kitDir], errors);

  if (index) {
    // Kit files the problem above leaves unloaded are not reported again, one by one.
    errors.push(
      ...checkWiring(
        index,
        { app: files.index, kit: kitFiles.index ?? files.index },
        design,
        checked,
        kitErrors.length > 0,
      ),
    );
  }

  return sources.length + 1 + kitIndexCount;
}

function designFolders(designsDir: string): string[] {
  return readdirSync(designsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
}

export async function checkDesigns(options: IDesignCheckOptions): Promise<IDesignCheckResult> {
  const { designsDir, kitDesignsDir } = options;

  // A moved folder is reported as a check failure, not as readdirSync's ENOENT stack trace.
  if (!existsSync(designsDir)) {
    return {
      errors: [`${designsDir} is missing; the designs are not where this check looks`],
      designCount: 0,
      fileCount: 0,
    };
  }

  const folders = designFolders(designsDir);
  const errors: string[] = [];
  let fileCount = 0;

  const results = await Promise.all(
    folders.map(async (folder) => {
      const folderErrors: string[] = [];
      const count = await checkFolder(path.join(designsDir, folder), options, folderErrors);

      return { count, folderErrors };
    }),
  );

  for (const { count, folderErrors } of results) {
    fileCount += count;
    errors.push(...folderErrors);
  }

  const kitFolders = existsSync(kitDesignsDir) ? designFolders(kitDesignsDir) : [];

  for (const folder of kitFolders.filter((kitFolder) => !folders.includes(kitFolder))) {
    errors.push(`${path.join(kitDesignsDir, folder)}  no design folder ${path.join(designsDir, folder)} loads it`);
  }

  // A problem in a file that index.scss loads is reported once, at the line that wrote it.
  return { errors: [...new Set(errors)], designCount: folders.length, fileCount };
}

function isPresetLayer(atRule: AtRule): boolean {
  return atRule.parent?.type === "root" && `@${atRule.name} ${atRule.params.trim()}` === PRESET_LAYER && !!atRule.nodes;
}

function presetRuleProblems(rule: Rule, preset: string, blocks: Set<string>): string[] {
  const place = wrappers(rule);
  const problems = rule.selectors.map((selector) => checkPresetSelector(selector, preset, blocks));

  if (place !== PRESET_LAYER && !place.startsWith(`${PRESET_LAYER} > `)) {
    problems.unshift(`"${rule.selector}" ships outside ${PRESET_LAYER}`);
  }

  return problems.filter((problem): problem is string => problem !== null);
}

/** A declaration on the preset's html alone, where a token is inherited, so a block's own setting wins. */
function isOnPresetRoot(node: Declaration, preset: string): boolean {
  const rule = node.parent;

  return rule?.type === "rule" && rule.selectors.some((selector) => isRootSelector(selector, preset, "data-preset"));
}

function checkPresetFile(
  css: Root,
  file: string,
  preset: string,
  blocks: Set<string>,
  semantics: ReadonlySet<string>,
): string[] {
  const errors: string[] = [];
  const report: ReportType = (node, message) => errors.push(`${where(node, file)}  ${message}`);
  const reportColor = colorReporter(errors, file);
  const isAllowed = (atRule: AtRule) => ALLOWED_AT_RULES.has(atRule.name) || isPresetLayer(atRule);
  const places = `dark-mode rules go under html.dark[data-preset="${preset}"], the rest under html[data-preset="${preset}"]`;

  for (const node of shippedNodes(css, isAllowed, report, "a preset stylesheet")) {
    reportMedia(node, report, "a preset stylesheet", places);

    if (node.type === "rule") {
      for (const problem of presetRuleProblems(node, preset, blocks)) {
        report(node, problem);
      }
    } else if (node.type === "decl") {
      const problem =
        isOnPresetRoot(node, preset) && !unescapeIdent(node.prop).startsWith("--vc-")
          ? "the preset's html takes public --vc-* tokens only"
          : colorProblem(node, semantics, { isPreset: true }, DROP_SHADOW_STEPS);

      if (problem) {
        reportColor(node, problem);
      }
    }
  }

  return errors;
}

/** Every `<name>.scss` next to the preset JSON files: a preset's optional stylesheet. */
export async function checkPresets({
  presetsDir,
  stockPresetsDir,
  blocks,
  semantics,
}: IPresetCheckOptions): Promise<IPresetCheckResult> {
  // A moved folder fails the check, as in checkDesigns, instead of passing with nothing checked.
  if (!existsSync(presetsDir)) {
    return { errors: [`${presetsDir} is missing; the presets are not where this check looks`], fileCount: 0 };
  }

  const files = entriesOf(presetsDir)
    .filter((entry) => entry.isFile() && entry.name.endsWith(".scss"))
    .map((entry) => entry.name);

  if (!files.length) {
    return { errors: [], fileCount: 0 };
  }

  const errors: string[] = [];

  const compiled = await Promise.all(
    files.map(async (name) => {
      const compileErrors: string[] = [];
      const css = await compileOrReport(path.join(presetsDir, name), [presetsDir], compileErrors);

      return { css, compileErrors };
    }),
  );

  for (const [position, name] of files.entries()) {
    const file = path.join(presetsDir, name);
    const preset = path.basename(name, ".scss");
    const { css, compileErrors } = compiled[position];

    if (preset.endsWith(".dark")) {
      errors.push(`${file}  dark rules go in ${preset.slice(0, -".dark".length)}.scss under html.dark[data-preset]`);

      continue;
    }

    const json = `${preset}.json`;

    if (
      !existsSync(path.join(presetsDir, json)) &&
      !(stockPresetsDir && existsSync(path.join(stockPresetsDir, json)))
    ) {
      errors.push(`${file}  is a preset's stylesheet only next to its preset: ${preset}.json is missing`);
    }

    errors.push(...compileErrors);

    if (css) {
      errors.push(...checkPresetFile(css, file, preset, blocks, semantics));
    }
  }

  return { errors: [...new Set(errors)], fileCount: files.length };
}

async function main(): Promise<void> {
  const { blocks, kitBlocks } = collectBlocks(".");
  const semantics = colorSemantics();
  const designs = await checkDesigns({
    designsDir: "client-app/designs",
    kitDesignsDir: "client-app/ui-kit/styles/designs",
    kitDesignsRef: "@/ui-kit/styles/designs",
    blocks,
    kitBlocks,
    semantics,
  });
  const kitPresets = await checkPresets({ presetsDir: "client-app/ui-kit/presets", blocks: kitBlocks, semantics });
  const appPresets = await checkPresets({
    presetsDir: "client-app/assets/presets",
    stockPresetsDir: "client-app/ui-kit/presets",
    blocks,
    semantics,
  });
  const presets = {
    errors: [...kitPresets.errors, ...appPresets.errors],
    fileCount: kitPresets.fileCount + appPresets.fileCount,
  };
  const errors = [...designs.errors, ...presets.errors];

  if (errors.length) {
    console.error(`Design check failed (${errors.length}):\n  ${errors.join("\n  ")}`);
    process.exit(1);
  }

  console.log(
    `Design check passed: ${designs.designCount} designs, ${designs.fileCount} files, ${presets.fileCount} preset stylesheets.`,
  );
}

// vite-node leaves the script out of process.argv, so a test import is told apart by vitest's flag.
if (!process.env.VITEST) {
  await main();
}
