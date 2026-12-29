import selectorParser from "postcss-selector-parser";
import { decodeCssHex } from "../css-escape.js";
import { APP_LAYER, KIT_LAYER, PRESET_LAYER, THEME_LAYER } from "./theme-folder.js";
import type { Declaration, Root } from "postcss";

// The design rules scripts/check-designs.ts and the Site Builder theme compiler share; the compiler runs in the
// browser, so this file imports no Node module. The rules are in client-app/assets/styles/README.md.

export type FileKindType = "tokens" | "blocks" | "dark";
/** Whose blocks a file styles, ui-kit's or the app's: its rules ship in `vc.design.kit` or `vc.design.app`. */
export type OwnerType = "kit" | "app";

/** A media query on the OS colour scheme. */
const OS_COLOR_SCHEME = /prefers-color-scheme/i;
/** The same as in postcss.sfc-layers.cjs, by which the build moves print rules to vc.print. */
const PRINT_QUERY = /^\s*(?:only\s+)?print\b/i;
/** A custom property where a declaration may start, so a name inside `var()` is none. */
const CUSTOM_DECLARATION = /(?<=^|[;{}])\s*(--[\w-]+)\s*:/g;

/** The kit names its public colour tokens `…color…`, `…bg…`, `…-text`, `…-border` or `…-icon`. */
const COLOR_TOKEN = /(?:color|bg)|(?:-(?:text|border|icon)$)/i;
/** A shadow token holds its shadow's colour: `--vc-widget-shadow`, `--vc-shadow-md-1`. */
const SHADOW_TOKEN = /^--vc-(?:[a-z\d]+-)*shadow(?:-[a-z\d]+)*$/i;
/**
 * The default `shadow` step keeps Tailwind's black when a design reshapes it, and so do the theme's `drop-shadow-*`
 * steps (`dropShadowSteps`) and the plate shadow (`PLATE_SHADOW`); the other `shadow-*` steps read the preset.
 */
const BLACK_SHADOW = /^--vc-shadow-default-\d+$/;
/** The shadow soft's dark header and footer plates share, which they draw as the default step's second part. */
const PLATE_SHADOW = "--vc-plate-shadow";
const DROP_SHADOW = "--tw-drop-shadow";
const DEFAULT_SHADOW_BLACK = /(?<![\w-])rgb\(\s*0\s+0\s+0\s*\/\s*[\d.]+%?\s*\)/gi;
/** The default step's black in its token's fallback, as `@apply shadow` writes it. */
const DEFAULT_SHADOW_FALLBACK_BLACK =
  /(var\(\s*--vc-shadow-default-\d+\s*,[^()]*)(?<![\w-])rgb\(\s*0\s+0\s+0\s*\/\s*[\d.]+%?\s*\)/gi;
/** Tailwind's shadow geometry, which reads the colour from `--tw-shadow-color`. */
const SHADOW_GEOMETRY = "--tw-shadow-colored";
const COLOR_PROPERTY = /^(?:color|fill|stroke|.+-color)$/i;
/** A shorthand counts with or without a `-webkit-` or `-moz-` prefix: `-webkit-column-rule` is `column-rule`. */
const COLOR_SHORTHAND =
  /^(?:-(?:webkit|moz)-)?(?:background|outline|column-rule|text-decoration|text-emphasis|box-shadow|text-shadow|text-stroke|filter|backdrop-filter)$/;
/** The shorthands without a colour longhand; the others have `<shorthand>-color`. */
const NO_COLOR_LONGHAND = /(?:shadow|filter)$/;
/** `border` and its sides, `border-inline-start` too; `before` and `after` are the sides of `-webkit-border-before`. */
const BORDER_SHORTHAND =
  /^(?:-(?:webkit|moz)-)?border(?:-(?:block|inline))?(?:-(?:top|right|bottom|left|before|after|start|end))?$/;
// Tailwind writes these besides the `--tw-*-color` tokens: a gradient's stops and the alpha of a colour.
const TAILWIND_COLOR = /^--tw-(?:gradient-(?:from|to)|(?:bg|text|border|divide|placeholder|ring)-opacity)$/;
const NO_COLOR = new Set([
  "transparent",
  "currentcolor",
  "inherit",
  "initial",
  "unset",
  "revert",
  "revert-layer",
  "none",
  "auto",
]);
const NAMED_COLORS = new Set(
  `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood
cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray
darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen
darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue
firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew
hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan
lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray
lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid
mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream
mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen
paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue
saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen
steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen`.split(/\s+/),
);
/** What a colour may read besides the `_colors.scss` semantics: the preset's keys, public tokens, Tailwind's own. */
const PRESET_VARIABLE = /^--(?:color|vc|tw)-/;
/** A component's public token or Tailwind's own; any other custom property is private, a preset key included. */
const PUBLIC_VARIABLE = /^--(?:vc|tw)-/;
const COLOR_RULE = "colours come only from preset variables";
const QUOTED_OR_URL = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|url\([^)]*\)/gi;
/** A string or a `url()` matches first, so a `//` inside one starts no comment. */
const TEXT_OR_SCSS_COMMENT = new RegExp(String.raw`(${QUOTED_OR_URL.source})|/\*[\s\S]*?\*/|//[^\n]*`, "gi");
const VAR_REFERENCE = /var\(\s*(--[^\s,)]+)/gi;
const COLOR_FUNCTION = /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\(/i;
const COLOR_FUNCTION_CALL = /(?<![\w-])(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\(/gi;
/** Relative colour syntax, `rgb(from var(--color-x) r g b / 0.5)`: the colour is its origin's. */
const RELATIVE_COLOR = /^\s*from\s/i;
/** Alpha 0, `rgb(0 0 0 / 0)` or `rgba(0, 0, 0, 0)`: transparent, as Tailwind writes it in a gradient stop. */
const ZERO_ALPHA = /^(?:[^(),/]*\/|(?:[^(),/]*,){3})\s*(?:0*\.)?0+%?\s*\)/;
const HEX = /#[\da-f]+/gi;
/** A hex colour with alpha 0, `#fff0` or `#ffffff00`; `#0000` is Tailwind's fallback, `var(--tw-shadow, 0 0 #0000)`. */
const ZERO_ALPHA_HEX = /^#(?:[\da-f]{3}0|[\da-f]{6}00)$/i;
/**
 * The text before a relative colour's origin, whose alpha does not count: `rgb(from rgb(0 0 0 / 0) r g b / 1)`, also
 * in a `var()` fallback, `rgb(from var(--x, #fff0) r g b / 1)`, which reads `from  , #fff0` once the `var(--x` is cut.
 */
const BEFORE_ORIGIN = /(?<![\w-])from\s+(?:,\s*)*$/i;
/** A word, not a function's name: `tan(10deg)` holds no colour. */
const IDENTIFIER = /(?<![\w-])[a-z][\w-]*(?![\w(-])/gi;

/** The block a class names: `.vc-button--primary:hover` gives `vc-button`. */
const LEADING_BLOCK = /^\.((?:[a-z0-9]|-(?!-))+)/i;

/** Vue transition classes (`fade-enter-active`, `list-move`) and state classes (`is-visible`, `has-x`). */
const NOT_A_BLOCK = /^(?:is|has)-|-(?:enter|leave)-(?:from|active|to)$|-move$/i;

export function blockOf(className: string): string | undefined {
  const block = LEADING_BLOCK.exec(`.${className}`)?.[1];

  return block && !NOT_A_BLOCK.test(block) ? block : undefined;
}

/** `null` when a selector's last compound has a class of a component's block, otherwise why not. */
function checkLastCompound(
  selector: string,
  compounds: selectorParser.Node[][],
  blocks: ReadonlySet<string>,
): string | null {
  const last = compounds.at(-1) ?? [];
  const isStyled = last.some((node) => node.type === "class" && blocks.has(blockOf(node.value) ?? ""));

  return isStyled ? null : `"${selector}" styles no block: its last compound has no class of a component's block`;
}

function isHtml(node: selectorParser.Node): boolean {
  return node.type === "tag" && node.value.toLowerCase() === "html";
}

function isDark(node: selectorParser.Node): boolean {
  return node.type === "class" && node.value === "dark";
}

function prefixKind(
  compound: selectorParser.Node[],
  design: string,
  attribute = "data-design",
): FileKindType | undefined {
  const isDesign = (node: selectorParser.Node) =>
    node.type === "attribute" &&
    node.attribute.toLowerCase() === attribute &&
    node.operator === "=" &&
    node.value === design;
  const count = (test: (node: selectorParser.Node) => boolean) => compound.filter(test).length;

  if (count(isHtml) !== 1 || count(isDesign) !== 1 || count(isDark) > 1) {
    return undefined;
  }

  if (compound.length !== 2 + count(isDark)) {
    return undefined;
  }

  return count(isDark) ? "dark" : "blocks";
}

function splitCompounds(selector: string): selectorParser.Node[][] {
  let last: selectorParser.Node[] = [];
  const compounds = [last];

  selectorParser((root) => {
    root.first.each((node) => {
      if (node.type === "combinator") {
        last = [];
        compounds.push(last);
      } else {
        last.push(node);
      }
    });
  }).processSync(selector);

  return compounds;
}

/** `:not(:not(.x))` names `.x` again. */
function isNegated(node: selectorParser.Node): boolean {
  let negated = false;

  for (let parent = node.parent; parent; parent = parent.parent) {
    negated = negated !== (parent.type === "pseudo" && parent.value === ":not");
  }

  return negated;
}

function isClassAttribute(node: selectorParser.Node): node is selectorParser.Attribute {
  return node.type === "attribute" && node.attribute.toLowerCase() === "class";
}

/** `[class]` by presence, prefix or substring could match any class, so it is not read as classes. */
function isUnreadableClassMatch(node: selectorParser.Node): boolean {
  return isClassAttribute(node) && node.operator !== "=" && node.operator !== "~=";
}

/**
 * `null`, or why a block or dark file's selector matches `[class]` by presence, prefix or substring outside `:not()`,
 * or styles no block. Any component's block counts, not only the file's own: a design may restyle any component.
 */
export function checkStyledBlock(selector: string, blocks: ReadonlySet<string>): string | null {
  let matchesClass = false;

  selectorParser((root) => {
    root.walk((node) => {
      if (isUnreadableClassMatch(node) && !isNegated(node)) {
        matchesClass = true;
      }
    });
  }).processSync(selector);

  return matchesClass
    ? `"${selector}" matches [class] by presence, prefix or substring; name the class`
    : checkLastCompound(selector, splitCompounds(selector), blocks);
}

/** The design's or the preset's html alone (`html[data-design="<name>"]`, `html.dark[data-preset="<name>"]`). */
function isRootSelector(selector: string, name: string, attribute = "data-design"): boolean {
  const compounds = splitCompounds(selector);

  return compounds.length === 1 && prefixKind(compounds[0], name, attribute) !== undefined;
}

export function checkTokensSelector(selector: string, design: string): string | null {
  return isRootSelector(selector, design)
    ? null
    : `"${selector}": _tokens.scss sets tokens only on html[data-design="${design}"] or html.dark[data-design="${design}"]`;
}

/** `null` when a block or dark file's selector leaves `html`, `[data-design]` and `.dark` to index.scss, else why. */
export function checkBlockSelector(
  selector: string,
  block: string,
  kind: Exclude<FileKindType, "tokens"> = "blocks",
): string | null {
  let namesWiring = false;
  let namesDark = false;

  selectorParser((root) => {
    root.walk((node) => {
      if (isHtml(node) || (node.type === "attribute" && node.attribute.toLowerCase() === "data-design")) {
        namesWiring = true;
      }

      if (isDark(node)) {
        namesDark = true;
      }
    });
  }).processSync(selector);

  if (namesWiring) {
    return `"${selector}": a block file names no html and no [data-design]; index.scss adds them`;
  }

  // `.dark` is on <html>, so below the design's html it never matches.
  if (namesDark) {
    return kind === "dark"
      ? `"${selector}": a dark file names no .dark; index.scss adds it`
      : `"${selector}": a block file names no .dark; put dark rules in dark/${block}.scss`;
  }

  return null;
}

function isWiring(node: selectorParser.Node): boolean {
  return (
    isHtml(node) ||
    isDark(node) ||
    (node.type === "attribute" && ["data-design", "data-preset"].includes(node.attribute.toLowerCase()))
  );
}

/** `null` when a preset stylesheet's selector is allowed, otherwise why it is not. */
export function checkPresetSelector(selector: string, preset: string, blocks: ReadonlySet<string>): string | null {
  const [prefix, ...below] = splitCompounds(selector);

  if (!prefixKind(prefix, preset, "data-preset")) {
    return `"${selector}": a preset stylesheet sets tokens on html[data-preset="${preset}"] or html.dark[data-preset="${preset}"], or styles blocks below them`;
  }

  if (!below.length) {
    return null;
  }

  if (below.flat().some(isWiring)) {
    return `"${selector}": html, .dark, [data-preset] and [data-design] belong to the prefix only`;
  }

  return checkLastCompound(selector, below, blocks);
}

/** The selector below the prefix; `keepCombinator` keeps a child or sibling combinator the file wrote first. */
export function stripPrefix(
  selector: string,
  kind: FileKindType,
  design: string,
  keepCombinator = false,
): string | undefined {
  let stripped: string | undefined;

  selectorParser((root) => {
    const nodes = root.first.nodes;
    const end = nodes.findIndex((node) => node.type === "combinator");
    const combinator = end > 0 ? nodes[end] : undefined;
    const isDescendant = combinator?.type === "combinator" && combinator.value.trim() === "";

    if (combinator && (isDescendant || keepCombinator) && prefixKind(nodes.slice(0, end), design) === kind) {
      stripped = nodes
        .slice(isDescendant ? end + 1 : end)
        .map(String)
        .join("")
        .trim();
    }
  }).processSync(selector);

  return stripped;
}

export function hasCompoundBeforePrefix(selector: string, design: string): boolean {
  return splitCompounds(selector).some((compound, index) => index > 0 && prefixKind(compound, design) !== undefined);
}

/** Sass keeps an escape in an interpolated property name, `#{"--x-c\\6f lor"}`; the browser reads `--x-color`. */
function unescapeIdent(name: string): string {
  return name.replaceAll(/\\([0-9a-f]{1,6})\s?|\\(.)/gi, (_match, hex: string | undefined, char: string | undefined) =>
    hex ? decodeCssHex(hex) : (char ?? ""),
  );
}

export function isCustomProperty(prop: string): boolean {
  return unescapeIdent(prop).startsWith("--");
}

/** A custom property named as a colour token once its escapes are read, so `-\-x-bg` counts too. */
function isColorToken(prop: string): boolean {
  const name = unescapeIdent(prop);

  return name.startsWith("--") && name !== SHADOW_GEOMETRY && COLOR_TOKEN.test(name);
}

function hasColor(value: string): boolean {
  const variables = [...value.matchAll(VAR_REFERENCE)].map((match) => match[1]);
  const rest = value.replaceAll(VAR_REFERENCE, " ").toLowerCase();

  return (
    variables.some((name) => isColorToken(name)) ||
    COLOR_FUNCTION.test(rest) ||
    (rest.match(HEX) ?? []).some((hex) => !ZERO_ALPHA_HEX.test(hex)) ||
    (rest.match(IDENTIFIER) ?? []).some((word) => NAMED_COLORS.has(word))
  );
}

function setsColor(prop: string, value: string): boolean {
  const name = unescapeIdent(prop).toLowerCase();

  if (name.startsWith("--")) {
    return TAILWIND_COLOR.test(name);
  }

  if (COLOR_PROPERTY.test(name)) {
    return !NO_COLOR.has(value.trim().toLowerCase());
  }

  const text = value.replaceAll(QUOTED_OR_URL, " ");

  // A gradient's colours count in whatever property it stands; `bg-gradient-to-r` sets only a direction.
  return (/gradient\(/i.test(text) || COLOR_SHORTHAND.test(name) || BORDER_SHORTHAND.test(name)) && hasColor(text);
}

/**
 * `null` when every colour in a value comes from preset variables: `var()` of a preset key (`--color-*`), a name in
 * `semantics` (a `_colors.scss` semantic, in a design also an app block's own token that the design sets in the
 * block's own file), a public `--vc-*` token or Tailwind's `--tw-*`, `color-mix()` or a relative colour
 * of these, the keywords (`transparent` only where it is no origin) and a colour function or hex with alpha 0 that
 * is no origin; otherwise why not: the first foreign variable or literal.
 */
export function checkColorValue(value: string, semantics: ReadonlySet<string>): string | null {
  const text = value.replaceAll(QUOTED_OR_URL, " ");
  const foreign = [...text.matchAll(VAR_REFERENCE)]
    .map((match) => unescapeIdent(match[1]))
    .find((name) => !PRESET_VARIABLE.test(name) && !semantics.has(name));

  if (foreign) {
    return `var(${foreign}) is no preset variable`;
  }

  const rest = text.replaceAll(VAR_REFERENCE, " ").toLowerCase();
  // A relative colour's origin counts whatever its alpha: `rgb(from #fff0 r g b / 1)` is opaque.
  const isOrigin = (index: number) => BEFORE_ORIGIN.test(rest.slice(0, index));
  const hex = [...rest.matchAll(HEX)].find((match) => !ZERO_ALPHA_HEX.test(match[0]) || isOrigin(match.index));

  if (hex) {
    return `${hex[0]} is a literal colour`;
  }

  const literal = [...rest.matchAll(COLOR_FUNCTION_CALL)].find((match) => {
    const args = rest.slice(match.index + match[0].length);

    return match[1] !== "color-mix" && !RELATIVE_COLOR.test(args) && (!ZERO_ALPHA.test(args) || isOrigin(match.index));
  });

  if (literal) {
    return `${literal[1]}() without "from" is a literal colour`;
  }

  // `rgb(from transparent r g b / 1)` is opaque black.
  const named = [...rest.matchAll(IDENTIFIER)].find(
    (match) => NAMED_COLORS.has(match[0]) || (match[0] === "transparent" && isOrigin(match.index)),
  );

  return named ? `${named[0]} is a named colour` : null;
}

/** An app block's own token, `--<block>-…`, in its block's own file (`blocks/<block>.scss`, `dark/<block>.scss`). */
function isOwnToken(name: string, block: string | undefined): boolean {
  return block !== undefined && name.startsWith(`--${block}-`);
}

/** The cascade layer a file's rules go in. */
export function layerOfFile(kind: FileKindType | "preset", owner: OwnerType): string {
  if (kind === "tokens") {
    return THEME_LAYER;
  }

  if (kind === "preset") {
    return PRESET_LAYER;
  }

  return owner === "kit" ? KIT_LAYER : APP_LAYER;
}

/**
 * The app block whose own tokens a design file sets: a block or dark file's in the `vc.design.app` sublayer, named
 * after it. `_tokens.scss`, a preset stylesheet and a ui-kit block's files have none.
 */
export function ownBlockOf(kind: FileKindType | "preset", owner: OwnerType, block: string): string | undefined {
  return (kind === "blocks" || kind === "dark") && owner === "app" ? block : undefined;
}

/** The app blocks' own tokens `root` sets; `getOwnBlock` gives the block a declaration's file is named after. */
export function readOwnTokens(root: Root, getOwnBlock: (node: Declaration) => string | undefined): Set<string> {
  const names = new Set<string>();

  root.walkDecls((node) => {
    const name = unescapeIdent(node.prop);

    if (isOwnToken(name, getOwnBlock(node))) {
      names.add(name);
    }
  });

  return names;
}

/** Why a block or dark file may not have its name, or `undefined`. */
export function blockNameProblem(block: string, blocks: ReadonlySet<string>): string | undefined {
  return blocks.has(block) ? undefined : `.${block} is not a block of any component`;
}

/**
 * In a design: a colour property, a shorthand or gradient that holds a colour, a colour or shadow token, and a
 * public custom property or a block's own token whose value holds one (`--vc-brand: #e30613`, the `--tw-shadow`
 * of `shadow-[…]`).
 */
function isDesignColor(prop: string, value: string, text: string, isPublic: boolean): boolean {
  const name = unescapeIdent(prop);

  return (
    SHADOW_TOKEN.test(name) ||
    COLOR_PROPERTY.test(name) ||
    setsColor(prop, value) ||
    isColorToken(prop) ||
    (isPublic && hasColor(text))
  );
}

/** In a preset, what sets a colour and nothing else: a colour longhand (`border-color`, not `border`) or token. */
function isPresetColor(prop: string): boolean {
  const name = unescapeIdent(prop).toLowerCase();

  return COLOR_PROPERTY.test(name) || TAILWIND_COLOR.test(name) || isColorToken(prop);
}

/** Why a preset may not set a property; a shorthand that holds a colour sets geometry too, so its longhand is named. */
function presetProblem(prop: string, text: string): string {
  const name = unescapeIdent(prop).toLowerCase();
  const problem = "a preset stylesheet sets colours only";

  if (!(COLOR_SHORTHAND.test(name) || BORDER_SHORTHAND.test(name)) || !hasColor(text)) {
    return problem;
  }

  return NO_COLOR_LONGHAND.test(name)
    ? `a shorthand sets geometry too, and ${problem}; ${name} has no colour longhand`
    : `a shorthand sets geometry too, and ${problem}: set ${name}-color, not ${name}`;
}

/** Where a declaration stands, for `colorProblem`. */
interface IColorPlace {
  isPreset?: boolean;
  /** No private variable at all, colour or not: in a preset stylesheet and a design's `_tokens.scss`. */
  noPrivate?: boolean;
  /** The app block whose own file is checked: its own tokens are no private variables. */
  ownBlock?: string;
  /** In `_tokens.scss`, the blocks whose own tokens it may set, but for a colour (`--app-header-transition`). */
  tokenBlocks?: ReadonlySet<string>;
}

/**
 * Why a declaration breaks the colour rules, or `undefined`. A colour (`isDesignColor`) comes only from preset
 * variables, and no private variable carries one, whatever its name; in an app block's own file, the block's own
 * token is no private one. A preset stylesheet sets colour longhands and tokens only (`isPresetColor`) and no
 * private variable at all; nor does a design's `_tokens.scss`, but for a block's own token that holds no colour.
 * `drops` are the theme's `dropShadowSteps`.
 */
function colorProblem(
  { prop, value }: { prop: string; value: string },
  semantics: ReadonlySet<string>,
  { isPreset = false, noPrivate = isPreset, ownBlock, tokenBlocks = new Set() }: IColorPlace = {},
  drops: ReadonlySet<string> = new Set(),
): string | undefined {
  const name = unescapeIdent(prop);
  const text = value.replaceAll(QUOTED_OR_URL, " ");
  const isPublic = PUBLIC_VARIABLE.test(name) || isOwnToken(name, ownBlock);
  const isPrivate = isCustomProperty(prop) && !isPublic;
  const isColor = isPreset ? isPresetColor(prop) : isDesignColor(prop, value, text, isPublic);
  const keepsBlack = BLACK_SHADOW.test(name) || name === PLATE_SHADOW || (name === DROP_SHADOW && drops.has(value));
  const colors = (keepsBlack ? value.replaceAll(DEFAULT_SHADOW_BLACK, " ") : value).replaceAll(
    DEFAULT_SHADOW_FALLBACK_BLACK,
    "$1 ",
  );
  const valueProblem = isColor ? checkColorValue(colors, semantics) : null;
  const privateProblem = "a private variable; set the component's public --vc-* token, or the property itself";

  if (isPrivate && noPrivate && ![...tokenBlocks].some((block) => isOwnToken(name, block))) {
    return privateProblem;
  }

  if (!isColor && isPreset) {
    return presetProblem(prop, text);
  }

  if (valueProblem) {
    return `${valueProblem}; ${COLOR_RULE}`;
  }

  return isPrivate && hasColor(text) ? privateProblem : undefined;
}

/** `--tw-drop-shadow` as the theme's `drop-shadow-*` steps write it; an arbitrary `drop-shadow-[…]` is none of them. */
export function dropShadowSteps(dropShadow: Record<string, string | string[]>): Set<string> {
  return new Set(Object.values(dropShadow).map((step) => `drop-shadow(${[step].flat().join(") drop-shadow(")})`));
}

/** `scss` without its comments, each replaced by spaces, so every line and column stays put. */
export function blankScssComments(scss: string): string {
  return scss.replaceAll(TEXT_OR_SCSS_COMMENT, (match: string, text?: string) =>
    text === undefined ? match.replaceAll(/[^\n]/g, " ") : match,
  );
}

/** The semantic colours `_colors.scss` derives from the preset's keys, `--link-color` and the like. */
export function readColorSemantics(colorsScss: string): Set<string> {
  const declarations = blankScssComments(colorsScss).matchAll(CUSTOM_DECLARATION);

  return new Set([...declarations].map(([, name]) => name));
}

/** A declaration on the preset's html alone, where a token is inherited, so a block's own setting wins. */
function isOnPresetRoot(node: Declaration, preset: string): boolean {
  const rule = node.parent;

  return rule?.type === "rule" && rule.selectors.some((selector) => isRootSelector(selector, preset, "data-preset"));
}

/** Why no design holds a `@media` with these params: it follows the OS theme, or its every query is for print. */
export function mediaProblem(params: string): "os-theme" | "print" | undefined {
  if (OS_COLOR_SCHEME.test(params)) {
    return "os-theme";
  }

  return params.split(",").every((query) => PRINT_QUERY.test(query)) ? "print" : undefined;
}

/**
 * Why a selector, without the design's own html, may not stand in `block`'s file, or `null`.
 * `blocks` already holds `block`: the caller builds the set once per file.
 */
export function checkFileSelector(
  selector: string,
  block: string,
  kind: "blocks" | "dark",
  blocks: ReadonlySet<string>,
): string | null {
  return checkBlockSelector(selector, block, kind) ?? checkStyledBlock(selector, blocks);
}

export interface IDeclarationPlace {
  kind: FileKindType | "preset";
  /** The design's or the preset's name. */
  name: string;
  /** See `IColorPlace`. */
  ownBlock?: string;
}

/** Why a declaration may not stand in its file, or `undefined`. */
export function declarationProblem(
  node: Declaration,
  { kind, name, ownBlock }: IDeclarationPlace,
  blocks: ReadonlySet<string>,
  semantics: ReadonlySet<string>,
  drops: ReadonlySet<string>,
): string | undefined {
  if (kind === "preset") {
    return isOnPresetRoot(node, name) && !unescapeIdent(node.prop).startsWith("--vc-")
      ? "the preset's html takes public --vc-* tokens only"
      : colorProblem(node, semantics, { isPreset: true }, drops);
  }

  if (kind === "tokens") {
    return isCustomProperty(node.prop)
      ? colorProblem(node, semantics, { noPrivate: true, tokenBlocks: blocks }, drops)
      : "_tokens.scss sets custom properties only";
  }

  return colorProblem(node, semantics, { ownBlock }, drops);
}
