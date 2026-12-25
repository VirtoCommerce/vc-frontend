import postcss from "postcss";
import colorsSource from "@/assets/styles/_colors.scss?raw";
import {
  checkBlockSelector,
  checkPresetSelector,
  checkStyledBlock,
  checkTokensSelector,
  colorProblem,
  dropShadowSteps,
  isCustomProperty,
  isOnPresetRoot,
  isOwnToken,
  OS_COLOR_SCHEME,
  readColorSemantics,
  stripPrefix,
  unescapeIdent,
} from "@/core/utilities/design/rules";
import { getThemeFiles } from "@/core/utilities/design/theme-folder";
import { validateThemeCss } from "./css-validator";
import { getDropShadows } from "./tailwind";
import type { IThemeViolation } from "../builder-preview.protocol";
import type { IThemeFiles } from "@/core/utilities/design/theme-folder";
import type { AnyNode, AtRule, Declaration, Root, Rule } from "postcss";

// The rules Site Builder refuses a theme's CSS for, and, as hints under `style/`, the rules
// `scripts/check-designs.ts` applies to the bundled designs.

const HINT = "style/";

const BLOCKS = new Set(__SB_THEME_FACTS__.blocks);
const KIT_BLOCKS = new Set(__SB_THEME_FACTS__.kitBlocks);
const SEMANTICS: ReadonlySet<string> = readColorSemantics(colorsSource);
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

export interface IThemeCssChecks {
  /** What Site Builder refuses the CSS for. */
  violations: IThemeViolation[];
  /** The bundled designs' style rules: the server takes the theme anyway, and the preview applies it. */
  hints: IThemeViolation[];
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
  return !!rule.parent && isAtRule(rule.parent, "keyframes");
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

  // The file's own block counts even where no component defines it: `blockHints` reports that, by its name.
  return checkBlockSelector(below, block, kind) ?? checkStyledBlock(below, new Set([...BLOCKS, block]));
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

/** The app block whose own tokens a file sets: a block or dark file's in `vc.design.app`. */
function ownBlockOf({ layer, block }: IPlace): string | undefined {
  return layer === "vc.design.app" ? block : undefined;
}

/** The app blocks' own tokens the theme sets, each in its block's own file: its other files read them as semantics. */
function ownTokens(root: Root, placeOfNode: (node: AnyNode) => IPlace | undefined): Set<string> {
  const names = new Set<string>();

  root.walkDecls((node) => {
    const at = placeOfNode(node);
    const name = unescapeIdent(node.prop);

    if (at && isOwnToken(name, ownBlockOf(at))) {
      names.add(name);
    }
  });

  return names;
}

function declarationProblem(
  node: Declaration,
  place: IPlace,
  theme: string,
  reads: ReadonlySet<string>,
): string | undefined {
  const { kind } = place;

  if (kind === "tokens" && !isCustomProperty(node.prop)) {
    return "_tokens.scss sets custom properties only";
  }

  if (kind === "preset") {
    return isOnPresetRoot(node, theme) && !unescapeIdent(node.prop).startsWith("--vc-")
      ? "the preset's html takes public --vc-* tokens only"
      : colorProblem(node, SEMANTICS, { isPreset: true }, DROPS);
  }

  if (kind === "tokens") {
    return colorProblem(node, reads, { noPrivate: true, tokenBlocks: BLOCKS }, DROPS);
  }

  return colorProblem(node, reads, { ownBlock: ownBlockOf(place) }, DROPS);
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
  const reads = new Set([...SEMANTICS, ...ownTokens(root, place)]);

  root.walkRules((rule) => {
    const at = place(rule);

    if (at && !isKeyframeStep(rule)) {
      ruleHints(rule, at, theme, report);
    }
  });

  root.walkDecls((node) => {
    const at = place(node);
    const problem = at && declarationProblem(node, at, theme, reads);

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

/** The node `css`, the text `root` writes, has at each offset. */
function createNodeAt(root: Root): (offset: number) => AnyNode | undefined {
  const starts: number[] = [];
  const nodes: (AnyNode | undefined)[] = [];
  let length = 0;

  postcss.stringify(root, (part, node) => {
    starts.push(length);
    nodes.push(node);
    length += part.length;
  });

  return (offset) => {
    // the last part that starts at `offset` or before it
    let index = 0;
    let high = starts.length - 1;

    while (index < high) {
      const middle = Math.ceil((index + high) / 2);

      if (starts[middle] <= offset) {
        index = middle;
      } else {
        high = middle - 1;
      }
    }

    while (index > 0 && !nodes[index]) {
      index--;
    }

    return nodes[index];
  };
}

/** Collects each finding once, at the file and line `locate` maps its node to. */
function createReport(context: IThemeCssContext): [found: Map<string, IThemeViolation>, report: ReportType] {
  const { index } = getThemeFiles(context.theme);
  const found = new Map<string, IThemeViolation>();
  const report: ReportType = (node, rule, message) => {
    const { file, line } = node ? context.locate(node) : { file: index, line: 0 };

    found.set(`${file}|${line}|${rule}|${message}`, { file, line, rule, message });
  };

  return [found, report];
}

/** The compiled theme's violations, read on `css` as Site Builder reads it, and its hints. */
export function checkThemeCss(root: Root, css: string, context: IThemeCssContext): IThemeCssChecks {
  const [violations, reportViolation] = createReport(context);
  const [hints, reportHint] = createReport(context);
  const nodeAt = createNodeAt(root);

  for (const { offset, rule, message } of validateThemeCss(css, context.theme, context.assetsBaseUrl)) {
    reportViolation(offset === undefined ? undefined : nodeAt(offset), rule, message);
  }

  checkStyle(root, context, reportHint);

  return {
    violations: [...violations.values()],
    hints: [...hints.values(), ...blockHints(context.paths, getThemeFiles(context.theme))],
  };
}
