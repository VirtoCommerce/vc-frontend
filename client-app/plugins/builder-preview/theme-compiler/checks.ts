import colorsSource from "@/assets/styles/_colors.scss?raw";
import {
  checkBlockSelector,
  checkForeignBlocks,
  checkPresetSelector,
  checkTokensSelector,
  colorProblem,
  dropShadowSteps,
  isCustomProperty,
  isRootSelector,
  prefixKind,
  splitCompounds,
  stripPrefix,
  unescapeIdent,
} from "@/core/utilities/design/rules";
import { getThemeFiles, THEME_LAYERS } from "@/core/utilities/design/theme-folder";
import { getDropShadows } from "./tailwind";
import type { IThemeViolation } from "../builder-preview.protocol";
import type { IThemeFiles } from "@/core/utilities/design/theme-folder";
import type { AnyNode, AtRule, Container, Declaration, Root, Rule } from "postcss";

// The security subset Site Builder's server enforces on a theme's CSS, and, as hints under `style/`, the rules
// `scripts/check-designs.ts` applies to the bundled designs.

const HINT = "style/";
const CSS_MAX_BYTES = 1024 * 1024;
const LAYER_AT_RULES = new Set(["media", "supports", "container"]);
const SAFE_DATA_URL = /^data:image\/(?:svg\+xml|png|webp|gif|jpeg)[;,]/i;
const URL_FUNCTION = /(?<![\w-])(?:url|src)\(\s*(?:"([^"]*)"|'([^']*)'|([^\s"')]*))\s*\)/gi;
const IMAGE_SET = /(?<![\w-])(?:-webkit-)?image-set\(/gi;
const IMAGE_TYPE = /(?<![\w-])type\(\s*(?:"[^"]*"|'[^']*')\s*\)/gi;
const QUOTED = /"([^"]*)"|'([^']*)'/g;
const FORBIDDEN = [/expression\(/i, /(?<![\w-])behavior\s*:/i, /-moz-binding/i, /javascript:/i];
const OS_COLOR_SCHEME = /prefers-color-scheme/i;
const COLOR_SEMANTIC = /^\s*(--[\w-]+)\s*:/gm;

const BLOCKS = new Set(__SB_THEME_FACTS__.blocks);
const KIT_BLOCKS = new Set(__SB_THEME_FACTS__.kitBlocks);
const SEMANTICS: ReadonlySet<string> = new Set([...colorsSource.matchAll(COLOR_SEMANTIC)].map(([, name]) => name));
// ui-kit renders without the app, so a kit block's file reads no app colour.
const NO_SEMANTICS: ReadonlySet<string> = new Set();
const DROPS = dropShadowSteps(getDropShadows());

/** Where a compiled node comes from in the theme folder. */
export type LocateType = (node: AnyNode) => { file: string; line: number };

/** `undefined`: the whole theme, reported on its index file. */
type ReportType = (node: AnyNode | undefined, rule: string, message: string) => void;

interface IPlace {
  kind: "tokens" | "blocks" | "dark" | "preset";
  file: string;
  block: string;
  layer: string;
}

export interface IThemeCssContext {
  theme: string;
  /** Every path of the theme folder. */
  paths: string[];
  assetsBaseUrl: string | undefined;
  locate: LocateType;
}

/** A style rule's hint: the server takes the theme anyway, and the preview applies it. */
export function isHint(violation: IThemeViolation): boolean {
  return violation.rule.startsWith(HINT);
}

function describe(node: AnyNode): string {
  switch (node.type) {
    case "rule":
      return `"${node.selector}"`;
    case "atrule":
      return `@${node.name} ${node.params}`.trim();
    case "decl":
      return node.prop;
    default:
      return node.type;
  }
}

function isAtRule(node: AnyNode, name: string): node is AtRule {
  return node.type === "atrule" && node.name.toLowerCase() === name;
}

function startsWithPrefix(selector: string, theme: string, attribute: string): boolean {
  try {
    const [first] = splitCompounds(selector);

    return !!first && prefixKind(first, theme, attribute) !== undefined;
  } catch {
    return false;
  }
}

function checkRule(rule: Rule, theme: string, attribute: string, report: ReportType): void {
  for (const selector of rule.selectors) {
    if (!startsWithPrefix(selector, theme, attribute)) {
      report(rule, "selector", `"${selector}" does not start with html[${attribute}="${theme}"]`);
    }
  }

  rule.each((child) => {
    if (child.type !== "decl" && child.type !== "comment") {
      report(child, "selector", `${describe(child)}: a theme's CSS has no nested rules`);
    }
  });
}

function checkLayerContent(container: Container, theme: string, attribute: string, report: ReportType): void {
  container.each((node) => {
    if (node.type === "rule") {
      checkRule(node, theme, attribute, report);
    } else if (node.type === "decl") {
      report(node, "layer", `${node.prop}: a declaration outside a rule`);
    } else if (node.type === "atrule" && LAYER_AT_RULES.has(node.name.toLowerCase())) {
      checkLayerContent(node, theme, attribute, report);
    } else if (node.type === "atrule" && !["keyframes", "font-face"].includes(node.name.toLowerCase())) {
      report(
        node,
        "at-rule",
        `@${node.name}: inside a layer a theme writes only @media, @supports, @container, @keyframes and @font-face`,
      );
    }
  });
}

function checkLayer(atRule: AtRule, theme: string, report: ReportType): void {
  const names = atRule.params.split(",").map((name) => name.trim());
  const foreign = names.filter((name) => !THEME_LAYERS.includes(name));

  if (foreign.length) {
    report(atRule, "layer", `@layer ${atRule.params}: a theme writes only in ${THEME_LAYERS.join(", ")}`);
  } else if (atRule.nodes && names.length !== 1) {
    report(atRule, "layer", `@layer ${atRule.params}: a layer block names one layer`);
  } else if (atRule.nodes) {
    checkLayerContent(atRule, theme, names[0] === "vc.preset" ? "data-preset" : "data-design", report);
  }
}

/** Rule 1 and 2: every rule in a theme's layer, under the theme's html. */
function checkStructure(root: Root, theme: string, report: ReportType): void {
  root.each((node) => {
    if (isAtRule(node, "layer")) {
      checkLayer(node, theme, report);
    } else if (!isAtRule(node, "keyframes") && !(isAtRule(node, "charset") && node === root.first)) {
      report(node, "layer", `${describe(node)} sits outside @layer ${THEME_LAYERS.join(", ")}`);
    }
  });
}

/** The index of the `)` that closes the parenthesis opened just before `start`. */
function closingParen(value: string, start: number): number {
  let depth = 1;
  let quote = "";

  for (let index = start; index < value.length; index++) {
    const char = value[index];

    if (quote) {
      quote = char === quote ? "" : quote;
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === "(" || char === ")") {
      depth += char === "(" ? 1 : -1;
    }

    if (!depth) {
      return index;
    }
  }

  return value.length;
}

function urlsOf(value: string): string[] {
  const urls = [...value.matchAll(URL_FUNCTION)].map(([, double, single, bare]) => double ?? single ?? bare);

  for (const match of value.matchAll(IMAGE_SET)) {
    const start = match.index + match[0].length;
    const inner = value.slice(start, closingParen(value, start)).replaceAll(IMAGE_TYPE, " ");

    urls.push(...[...inner.matchAll(QUOTED)].map(([, double, single]) => double ?? single));
  }

  return urls.map((url) => url.trim());
}

/** Rule 3: a URL is the asset library's or an image's `data:`. */
function checkUrls(root: Root, assetsBaseUrl: string | undefined, report: ReportType): void {
  root.walkDecls((node) => {
    for (const url of urlsOf(unescapeIdent(node.value))) {
      if (!SAFE_DATA_URL.test(url) && !(assetsBaseUrl && url.startsWith(assetsBaseUrl))) {
        report(node, "url", `${node.prop}: "${url.slice(0, 80)}" is neither the asset library's nor an image's data:`);
      }
    }
  });
}

function textOf(node: AnyNode): string {
  switch (node.type) {
    case "decl":
      return unescapeIdent(`${node.prop}:${node.value}`);
    case "rule":
      return node.selector;
    case "atrule":
      return `@${node.name} ${node.params}`;
    case "comment":
      return node.text;
    default:
      return "";
  }
}

/** Rule 4: no script hooks anywhere. */
function checkContent(root: Root, report: ReportType): void {
  root.walk((node) => {
    const text = textOf(node);
    const found = FORBIDDEN.map((pattern) => pattern.exec(text)).find(Boolean);

    if (found) {
      report(node, "content", `${describe(node)}: "${found[0]}" is not allowed in a theme`);
    }
  });
}

function layerOf(node: AnyNode): string | undefined {
  let parent = node.parent;

  while (parent) {
    if (isAtRule(parent as AnyNode, "layer")) {
      return (parent as AtRule).params.trim();
    }

    parent = parent.parent;
  }

  return undefined;
}

function isKeyframeStep(rule: Rule): boolean {
  return !!rule.parent && isAtRule(rule.parent as AnyNode, "keyframes");
}

function placeOf(file: string, files: IThemeFiles): IPlace | undefined {
  const block = file.slice(file.lastIndexOf("/") + 1, -".scss".length);
  const blockLayer = KIT_BLOCKS.has(block) ? "vc.design.kit" : "vc.design.app";

  if (file === files.tokens) {
    return { kind: "tokens", file, block, layer: "theme" };
  }

  if (file === files.presetStyles) {
    return { kind: "preset", file, block, layer: "vc.preset" };
  }

  if (file.startsWith(files.blocks) || file.startsWith(files.dark)) {
    return { kind: file.startsWith(files.dark) ? "dark" : "blocks", file, block, layer: blockLayer };
  }

  return undefined;
}

function selectorProblem(selector: string, { kind, block }: IPlace, theme: string): string | null {
  if (kind === "tokens") {
    return checkTokensSelector(selector, theme);
  }

  if (kind === "preset") {
    return checkPresetSelector(selector, theme, BLOCKS);
  }

  const below = stripPrefix(selector, kind, theme, true);

  if (below === undefined) {
    const html = kind === "dark" ? "html.dark" : "html";

    return `"${selector}": a ${kind} file's rules sit below ${html}[data-design="${theme}"], where index.scss loads it`;
  }

  return checkBlockSelector(below, block, kind) ?? checkForeignBlocks(below, block, BLOCKS);
}

function ruleHints(rule: Rule, place: IPlace, theme: string, report: ReportType): void {
  if (layerOf(rule) !== place.layer) {
    report(rule, `${HINT}layer`, `${describe(rule)}: ${place.file} goes in @layer ${place.layer}`);
  }

  for (const selector of rule.selectors) {
    let problem: string | null;

    try {
      problem = selectorProblem(selector, place, theme);
    } catch {
      // The security subset reports a selector it cannot read.
      problem = null;
    }

    if (problem) {
      report(rule, `${HINT}selector`, problem);
    }
  }
}

function isOnPresetRoot(node: Declaration, theme: string): boolean {
  const rule = node.parent;

  try {
    return rule?.type === "rule" && (rule as Rule).selectors.some((item) => isRootSelector(item, theme, "data-preset"));
  } catch {
    return false;
  }
}

function declarationProblem(node: Declaration, { kind, block }: IPlace, theme: string): string | undefined {
  if (kind === "tokens" && !isCustomProperty(node.prop)) {
    return "_tokens.scss sets custom properties only";
  }

  if (kind === "preset") {
    return isOnPresetRoot(node, theme) && !unescapeIdent(node.prop).startsWith("--vc-")
      ? "the preset's html takes public --vc-* tokens only"
      : colorProblem(node, SEMANTICS, { isPreset: true }, DROPS);
  }

  const isKitBlock = kind !== "tokens" && KIT_BLOCKS.has(block);
  const ownBlock = kind === "tokens" || isKitBlock ? undefined : block;

  return colorProblem(node, isKitBlock ? NO_SEMANTICS : SEMANTICS, { ownBlock }, DROPS);
}

/** A block or dark file named after no component's block. */
function blockHints(paths: string[], files: IThemeFiles): IThemeViolation[] {
  return paths
    .map((path) => placeOf(path, files))
    .filter((place): place is IPlace => !!place && place.kind !== "tokens" && place.kind !== "preset")
    .filter(({ block }) => !BLOCKS.has(block))
    .map(({ file, block }) => ({
      file,
      line: 0,
      rule: `${HINT}block`,
      message: `.${block} is not a block of any component`,
    }));
}

/** The rules of `scripts/check-designs.ts`, on the file each compiled node comes from. */
function checkStyle(root: Root, { theme, locate }: IThemeCssContext, report: ReportType): void {
  const files = getThemeFiles(theme);
  const place = (node: AnyNode) => placeOf(locate(node).file, files);

  root.walkRules((rule) => {
    const at = place(rule);

    if (at && !isKeyframeStep(rule)) {
      ruleHints(rule, at, theme, report);
    }
  });

  root.walkDecls((node) => {
    const at = place(node);
    const problem = at && declarationProblem(node, at, theme);

    if (problem) {
      report(node, `${HINT}color`, `${node.prop}: ${problem}`);
    }
  });

  root.walkAtRules("media", (node) => {
    if (OS_COLOR_SCHEME.test(node.params)) {
      report(node, `${HINT}media`, `@media ${node.params} follows the OS theme, not the storefront's html.dark`);
    }
  });
}

/**
 * The compiled theme's violations: the security subset first, which keeps the CSS from the storefront, then the
 * hints. Each is reported once, at the file and line `locate` maps its node to.
 */
export function checkThemeCss(root: Root, css: string, context: IThemeCssContext): IThemeViolation[] {
  const files = getThemeFiles(context.theme);
  const violations = new Map<string, IThemeViolation>();
  const report: ReportType = (node, rule, message) => {
    const { file, line } = node ? context.locate(node) : { file: files.index, line: 0 };

    violations.set(`${file}|${line}|${rule}|${message}`, { file, line, rule, message });
  };

  checkStructure(root, context.theme, report);
  checkUrls(root, context.assetsBaseUrl, report);
  checkContent(root, report);

  if (new TextEncoder().encode(css).length > CSS_MAX_BYTES) {
    report(undefined, "size", "the compiled CSS is over 1 MB");
  }

  checkStyle(root, context, report);

  return [...violations.values(), ...blockHints(context.paths, files)];
}
