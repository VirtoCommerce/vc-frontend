import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { globSync } from "glob";
import postcss from "postcss";
import { compileString } from "sass";
import tailwindcss from "tailwindcss";
import loadConfig from "tailwindcss/loadConfig.js";
import resolveConfig from "tailwindcss/resolveConfig.js";
import {
  checkBlockSelector,
  checkPresetSelector,
  checkStyledBlock,
  checkTokensSelector,
  colorProblem,
  dropShadowSteps,
  hasCompoundBeforePrefix,
  isCustomProperty,
  isOnPresetRoot,
  isOwnToken,
  OS_COLOR_SCHEME,
  readColorSemantics,
  stripPrefix,
  unescapeIdent,
} from "../client-app/core/utilities/design/rules.js";
import { collectBlocks } from "./design-blocks.js";
import type { FileKindType, IColorPlace } from "../client-app/core/utilities/design/rules.js";
import type { Dirent } from "node:fs";
import type { AtRule, ChildNode, Container, CssSyntaxError, Declaration, Root, Rule } from "postcss";
import type { Exception, Importer } from "sass";

// The rules are in client-app/assets/styles/README.md; `yarn lint` does not parse SCSS, so this runs in CI.

export {
  checkBlockSelector,
  checkColorValue,
  checkPresetSelector,
  checkStyledBlock,
  checkTokensSelector,
} from "../client-app/core/utilities/design/rules.js";
export { definedBlocks, sourceBlocks } from "./design-blocks.js";

export interface ICheckOptions {
  /** The blocks the stylesheets and components define, from `sourceBlocks`. */
  blocks: Set<string>;
  /** The semantic colours (`--link-color` …) a colour may read, from `colorSemantics`. */
  semantics: ReadonlySet<string>;
}

export interface IDesignCheckOptions extends ICheckOptions {
  designsDir: string;
  /** The blocks ui-kit defines: a design's files for them ship in `vc.design.kit`, every other block's in `vc.design.app`. */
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

/** Whose blocks a file styles, ui-kit's or the app's: its rules ship in `vc.design.kit` or `vc.design.app`. */
type OwnerType = "kit" | "app";

interface ICheckedFileType {
  file: string;
  kind: FileKindType;
  layer: OwnerType;
  /** How `index.scss` names the file: `tokens`, `blocks/<block>`, `dark/<block>`. */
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
const LAYOUT = new Map([
  ["design.ts", "file"],
  ["_tokens.scss", "file"],
  ["index.scss", "file"],
  ["blocks", "folder"],
  ["dark", "folder"],
]);
const DESIGN_ATTRIBUTE = /data-design\s*=\s*["']?([\w-]+)/g;
const COLORS_FILE = "client-app/assets/styles/_colors.scss";
const PRESET_LAYER = "@layer vc.preset";
const LOAD_CSS = /load-css\(\s*(?:\$url\s*:\s*)?["']([^"']+)["']/g;

/** At-rules a design file may emit; any other one, `@layer` or `@keyframes`, ships CSS out of its place. */
const ALLOWED_AT_RULES = new Set(["media", "supports", "container", "starting-style"]);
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
  return existsSync(file) ? readColorSemantics(readFileSync(file, "utf-8")) : new Set();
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

/** Where a design file's declarations stand. */
function colorPlaceOf(source: SourceType, blocks: ReadonlySet<string>): IColorPlace {
  return source.kind === "tokens" ? { noPrivate: true, tokenBlocks: blocks } : { ownBlock: ownBlockOf(source) };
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
  const place = colorPlaceOf(source, blocks);
  const errors: string[] = [];
  const keys = new Set<string>();
  const report: ReportType = (node, message) => errors.push(`${where(node, file)}  ${message}`);
  const block = path.basename(file, ".scss");
  const real = realpathSync(file);
  // The file's own block counts even where no component defines it: `blockFileErrors` reports that once, by its name.
  const styled = new Set([...blocks, block]);
  const selectorProblem = (selector: string) =>
    kind === "tokens"
      ? checkTokensSelector(selector, design)
      : (checkBlockSelector(selector, block, kind) ?? checkStyledBlock(selector, styled));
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
function checkWiring(index: Root, indexFile: string, design: string, checked: ICheckedFileType[]): string[] {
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
      errors.push(`${loadLine(indexFile, source.ref)}  ${outside(source)}`);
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
    if (!reported.has(source) && [...source.keys].some((key) => !loaded.has(key))) {
      errors.push(
        `${source.file}  index.scss does not load it: add @include meta.load-css("${source.ref}"); inside ${placeOf(source, design)}`,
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

function layoutOf(dir: string, errors: string[]): IDesignFiles {
  const files: IDesignFiles = { blocks: [], dark: [] };

  for (const entry of entriesOf(dir)) {
    const at = path.join(dir, entry.name);

    if (LAYOUT.get(entry.name) !== (entry.isDirectory() ? "folder" : "file")) {
      errors.push(`${at}  is not part of a design folder (design.ts, _tokens.scss, index.scss, blocks/, dark/)`);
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

function checkDesignName(file: string, design: string): string[] {
  const text = readFileSync(file, "utf-8");

  return [...text.matchAll(DESIGN_ATTRIBUTE)]
    .filter((match) => match[1] !== design)
    .map((match) => {
      const line = lineAt(text, match.index);

      return `${file}:${line}  data-design="${match[1]}" must be "${design}", the folder name`;
    });
}

/** The file is named after a block of a component. */
function blockFileErrors(file: string, blocks: Set<string>): string[] {
  const block = path.basename(file, ".scss");

  return blocks.has(block) ? [] : [`${file}  .${block} is not a block of any component`];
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

async function checkFolder(dir: string, options: IDesignCheckOptions, errors: string[]): Promise<number> {
  const { blocks, kitBlocks, semantics } = options;
  const design = path.basename(dir);

  if (!DESIGN_NAME.test(design) || design === CLASSIC) {
    errors.push(
      `${dir}  a design folder is named in lower case (a-z, 0-9, -), starts with a letter and is not "${CLASSIC}"`,
    );
  }

  const files = layoutOf(dir, errors);

  for (const file of [files.index, files.tokens]) {
    if (file) {
      errors.push(...checkDesignName(file, design));
    }
  }

  const sublayerOf = (file: string): OwnerType => (kitBlocks.has(path.basename(file, ".scss")) ? "kit" : "app");
  const sources: SourceType[] = [
    ...(files.tokens ? [{ file: files.tokens, kind: "tokens" as const, layer: "app" as const, ref: "tokens" }] : []),
    ...files.blocks.map((file) => ({
      file,
      kind: "blocks" as const,
      layer: sublayerOf(file),
      ref: `blocks/${path.basename(file, ".scss")}`,
    })),
    ...files.dark.map((file) => ({
      file,
      kind: "dark" as const,
      layer: sublayerOf(file),
      ref: `dark/${path.basename(file, ".scss")}`,
    })),
  ];
  const checked: ICheckedFileType[] = [];

  const compiled = await Promise.all(
    sources.map(async (source) => {
      const compileErrors: string[] = [];
      const css = await compileOrReport(source.file, [dir], compileErrors);

      return { css, compileErrors };
    }),
  );
  const reads = new Set([...semantics, ...ownTokens(sources, compiled)]);

  for (const [position, source] of sources.entries()) {
    const { css, compileErrors } = compiled[position];

    if (source.kind !== "tokens") {
      errors.push(...blockFileErrors(source.file, blocks));
    }

    errors.push(...compileErrors);

    if (css) {
      const result = checkCompiledFile(css, source, design, blocks, reads);

      errors.push(...result.errors);
      checked.push({ ...source, keys: result.keys });
    }
  }

  if (!files.index) {
    errors.push(`${path.join(dir, "index.scss")} is missing; a design ships only what its index.scss loads`);

    return sources.length;
  }

  const index = await compileOrReport(files.index, [dir], errors);

  if (index) {
    errors.push(...checkWiring(index, files.index, design, checked));
  }

  return sources.length + 1;
}

function designFolders(designsDir: string): string[] {
  return readdirSync(designsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
}

export async function checkDesigns(options: IDesignCheckOptions): Promise<IDesignCheckResult> {
  const { designsDir } = options;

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
  // ui-kit holds no design: nothing loads a file left in its old design folder.
  const kitDesignErrors = globSync("client-app/ui-kit/styles/designs/**", { posix: true, nodir: true }).map(
    (file) => `${file}  ui-kit holds no design: move it into client-app/designs/<name>/`,
  );
  const errors = [...kitDesignErrors, ...designs.errors, ...presets.errors];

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
