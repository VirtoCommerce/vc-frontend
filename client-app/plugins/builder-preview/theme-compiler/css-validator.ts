import { THEME_LAYERS } from "@/core/utilities/design/theme-folder";
import { IMAGE_FUNCTIONS, isDynamicFunction } from "@/shared/static-content/custom-sections/css-values";
import { toAssetUrl } from "@/shared/static-content/custom-sections/urls";
import { tokenizeCss } from "./css-tokens";
import type { CssTokenKindType, ICssToken } from "./css-tokens";

// The rules Site Builder's `ThemeCssValidator` refuses a theme's CSS for, read token by token as it reads them.

export interface IThemeCssError {
  /** Where the error is in the CSS; `undefined`: the whole CSS. */
  offset?: number;
  rule: string;
  message: string;
}

const MAX_CSS_BYTES = 1024 * 1024;
const MAX_DEPTH = 16;
const PRESET_LAYER = "vc.preset";
const BOM = "\uFEFF";
/** A lone surrogate: no UTF-8 text holds it. */
const LONE_SURROGATE_REGEX = /\p{Cs}/u;
const FORBIDDEN_TEXT_REGEX = /(?<![\w-])(?:expression\(|behavior:|-moz-binding|javascript:)/gi;
const CONTROL_REGEX = /\p{Cc}/u;
const DATA_IMAGE_REGEX = /^data:image\/(?:svg\+xml|png|webp|gif|jpeg)[;,]/i;
/** What a URL parser drops: whitespace and control characters. */
const SCRIPT_TEXT_NOISE_REGEX = /[\p{Zs}\p{Zl}\p{Zp}\p{Cc}]/gu;
const SCRIPT_PROPERTIES: ReadonlySet<string> = new Set(["-moz-binding", "behavior"]);
const CONDITIONAL_RULES: ReadonlySet<string> = new Set(["media", "supports", "container"]);
const COMBINATORS: ReadonlySet<string> = new Set([">", "+", "~", "|"]);

/** The server's names of its rules. */
const RULE = {
  layer: "layer",
  selector: "selector",
  url: "url",
  forbidden: "forbidden",
  syntax: "syntax",
  size: "size",
} as const;

type RuleNameType = (typeof RULE)[keyof typeof RULE];

function shorten(value: string): string {
  return value.length > 80 ? `${value.slice(0, 80)}…` : value;
}

function isWhitespaceToken(token: ICssToken): boolean {
  return token.kind === "whitespace";
}

function isNamed(token: ICssToken | undefined, kind: CssTokenKindType, name: string): boolean {
  return token?.kind === kind && token.value.toLowerCase() === name;
}

/** As a browser nests blocks: only the innermost block's closing token ends it. */
function track(open: CssTokenKindType[], kind: CssTokenKindType): void {
  switch (kind) {
    case "function":
    case "(":
      open.push(")");
      break;
    case "[":
      open.push("]");
      break;
    case "{":
      open.push("}");
      break;
    case ")":
    case "]":
    case "}":
      if (open.at(-1) === kind) {
        open.pop();
      }
      break;
    default:
      break;
  }
}

function findClose(tokens: ICssToken[], index: number): number {
  const open: CssTokenKindType[] = [];

  for (let at = index; at < tokens.length; at++) {
    track(open, tokens[at].kind);

    if (!open.length) {
      return at;
    }
  }

  return -1;
}

function split(prelude: ICssToken[], separator: CssTokenKindType): ICssToken[][] {
  const items: ICssToken[][] = [[]];
  const open: CssTokenKindType[] = [];

  for (const token of prelude) {
    if (!open.length && token.kind === separator) {
      items.push([]);
      continue;
    }

    track(open, token.kind);
    items.at(-1)?.push(token);
  }

  return items;
}

function trim(tokens: ICssToken[]): ICssToken[] {
  let start = 0;
  let end = tokens.length;

  while (start < end && isWhitespaceToken(tokens[start])) {
    start++;
  }

  while (end > start && isWhitespaceToken(tokens[end - 1])) {
    end--;
  }

  return tokens.slice(start, end);
}

/** A token as the server writes it back in a message. */
function textOf(token: ICssToken): string {
  switch (token.kind) {
    case "function":
      return `${token.value}(`;
    case "at-keyword":
      return `@${token.value}`;
    case "hash":
      return `#${token.value}`;
    case "string":
      return `"${token.value}"`;
    default:
      return token.value;
  }
}

function isKeyframeSelector(prelude: ICssToken[]): boolean {
  return split(prelude, ",").every((item) => {
    const [step, ...rest] = trim(item);

    return (
      !rest.length && (step?.kind === "percentage" || isNamed(step, "ident", "from") || isNamed(step, "ident", "to"))
    );
  });
}

/**
 * Idents joined by dots, separated by commas; `undefined` when the prelude is anything else. A dot inside an ident
 * stays escaped: `vc\.preset` is one top-level layer, not `vc.preset`.
 */
function readLayerNames(prelude: ICssToken[]): string[] | undefined {
  const names: string[] = [];

  for (const item of split(prelude, ",")) {
    const parts = trim(item);

    if (!parts.length && !names.length && prelude.every(isWhitespaceToken)) {
      return names;
    }

    const isName =
      parts.length % 2 === 1 &&
      parts.every((token, index) =>
        index % 2 === 0 ? token.kind === "ident" : token.kind === "delim" && token.value === ".",
      );

    if (!isName) {
      return undefined;
    }

    names.push(parts.map(({ kind, value }) => (kind === "ident" ? value.replaceAll(".", "\\.") : value)).join(""));
  }

  return names;
}

/** The server takes an asset URL only absolute and with no control character, then as the custom sections do. */
function isAssetUrl(url: string, assetsBaseUrl: string | undefined): boolean {
  if (CONTROL_REGEX.test(url)) {
    return false;
  }

  try {
    const { protocol } = new URL(url);

    return (protocol === "https:" || protocol === "http:") && toAssetUrl(url, assetsBaseUrl) !== undefined;
  } catch {
    return false;
  }
}

function isAllowedUrl(url: string, assetsBaseUrl: string | undefined): boolean {
  return isAssetUrl(url, assetsBaseUrl) || (DATA_IMAGE_REGEX.test(url) && !url.includes("#"));
}

function closesInnermost(open: string[], kind: CssTokenKindType): boolean {
  const innermost = open.at(-1);

  if (innermost === undefined) {
    return false;
  }

  if (kind === "]" || kind === "}") {
    return innermost === (kind === "]" ? "[" : "{");
  }

  return innermost !== "[" && innermost !== "{";
}

function nextNonWhitespace(tokens: ICssToken[], index: number): ICssToken | undefined {
  return tokens.slice(index).find((token) => !isWhitespaceToken(token));
}

/** The values a browser loads or runs, wherever they stand: URLs, and the script properties and functions. */
function checkValues(tokens: ICssToken[], assetsBaseUrl: string | undefined, errors: IThemeCssError[]): void {
  // As a browser nests blocks: a closing token that is not the innermost one's is a token like another.
  const open: string[] = [];
  const checkUrl = (url: string, offset: number) => {
    if (!isAllowedUrl(url, assetsBaseUrl)) {
      const message = `"${shorten(url)}" is neither a file of the asset library nor a data:image/ URL of svg+xml, png, webp, gif or jpeg`;

      errors.push({ offset, rule: RULE.url, message });
    }
  };

  tokens.forEach((token, index) => {
    const { kind, value, start: offset } = token;
    const name = value.toLowerCase();

    switch (kind) {
      case "url":
        checkUrl(value, offset);
        break;
      case "bad-url":
        errors.push({ offset, rule: RULE.url, message: "a url() that a browser cannot read" });
        break;
      case "bad-string":
        errors.push({ offset, rule: RULE.syntax, message: "a string not closed on its line" });
        break;
      case "string":
        if (IMAGE_FUNCTIONS.has(open.at(-1) ?? "")) {
          checkUrl(value, offset);
        } else if (value.replaceAll(SCRIPT_TEXT_NOISE_REGEX, "").toLowerCase().includes("javascript:")) {
          // A URL parser drops tabs and line breaks, so "java\tscript:" is read as "javascript:".
          errors.push({ offset, rule: RULE.forbidden, message: '"javascript:" is not allowed anywhere in the CSS' });
        }
        break;
      case "ident":
        if (SCRIPT_PROPERTIES.has(name)) {
          errors.push({ offset, rule: RULE.forbidden, message: `${name} runs script` });
        }
        break;
      case "function":
        checkFunction(tokens, index, open, errors);
        open.push(name);
        break;
      case "(":
      case "[":
      case "{":
        open.push(kind);
        break;
      case ")":
      case "]":
      case "}":
        if (closesInnermost(open, kind)) {
          open.pop();
        }
        break;
      default:
        break;
    }
  });
}

function checkFunction(tokens: ICssToken[], index: number, open: string[], errors: IThemeCssError[]): void {
  const offset = tokens[index].start;
  const name = tokens[index].value.toLowerCase();

  if (name === "expression") {
    errors.push({ offset, rule: RULE.forbidden, message: "expression() runs script" });
  }

  if (isDynamicFunction(name) && open.some((item) => IMAGE_FUNCTIONS.has(item))) {
    const message = `${name}() inside an image function, whose URL is then not known on save`;

    errors.push({ offset, rule: RULE.url, message });
  }

  if ((name === "url" || name === "src") && nextNonWhitespace(tokens, index + 1)?.kind !== "string") {
    errors.push({ offset, rule: RULE.url, message: `${name}() takes one quoted URL` });
  }
}

class ThemeCssParser {
  private position = 0;

  constructor(
    private readonly tokens: ICssToken[],
    private readonly theme: string,
    private readonly errors: IThemeCssError[],
  ) {}

  parseStylesheet(): void {
    while (this.skipWhitespace()) {
      const token = this.current;

      if (token.kind === "cdo" || token.kind === "cdc") {
        // ignored by a browser at the top level of a style sheet
        this.position++;
      } else if (token.kind === "}") {
        this.error(token.start, RULE.syntax, "a '}' that closes no block");
        this.position++;
      } else if (isNamed(token, "at-keyword", "charset")) {
        if (this.position !== 0) {
          this.error(token.start, RULE.syntax, "@charset only as the first thing in the CSS");
        }

        this.position++;
        this.skipRule();
      } else if (isNamed(token, "at-keyword", "layer")) {
        this.position++;
        this.parseLayer(token.start, 0);
      } else if (isNamed(token, "at-keyword", "keyframes")) {
        this.position++;
        this.parseKeyframes(token.start, 0);
      } else if (token.kind === "at-keyword") {
        const message = `@${token.value.toLowerCase()} is not allowed; outside a layer only @charset, @layer and @keyframes are`;

        this.error(token.start, RULE.layer, message);
        this.position++;
        this.skipRule();
      } else {
        const message = `a rule outside @layer; a rule stands in one of the layers ${THEME_LAYERS.join(", ")}`;

        this.error(token.start, RULE.layer, message);
        this.skipRule();
      }
    }
  }

  private get current(): ICssToken {
    return this.tokens[this.position];
  }

  private get isAtEnd(): boolean {
    return this.position >= this.tokens.length;
  }

  /** The start of the token at the reader's place, or of the last one. */
  private get here(): number {
    return this.tokens[Math.min(this.position, this.tokens.length - 1)]?.start ?? 0;
  }

  private isAt(kind: CssTokenKindType): boolean {
    return !this.isAtEnd && this.current.kind === kind;
  }

  private parseLayer(start: number, depth: number): void {
    const [prelude, isValid] = this.readPrelude();
    const names = readLayerNames(prelude);

    if (!isValid || !names) {
      this.error(start, RULE.layer, "@layer names layers, separated by commas");
      this.skipRuleEnd();
      return;
    }

    for (const layer of names.filter((name) => !THEME_LAYERS.includes(name))) {
      this.error(start, RULE.layer, `the layer "${layer}" is not one of ${THEME_LAYERS.join(", ")}`);
    }

    if (this.isAt(";")) {
      if (!names.length) {
        this.error(start, RULE.layer, "@layer names no layer");
      }

      this.position++;
    } else if (this.isAt("{")) {
      if (names.length !== 1) {
        const message =
          "a @layer block names exactly one layer of the list; an anonymous layer is not ordered among the storefront's";

        this.error(start, RULE.layer, message);
        this.skipBlock();
        return;
      }

      this.position++;
      this.parseRules(names[0], depth + 1);
    } else {
      this.error(start, RULE.syntax, "@layer without ';' or a block");
    }
  }

  /** The rules of a layer, or of a conditional rule in one, up to the block's end. */
  private parseRules(layer: string, depth: number): void {
    if (depth > MAX_DEPTH) {
      this.error(this.here, RULE.syntax, `rules nested more than ${MAX_DEPTH} deep`);
      this.position--;
      this.skipBlock();
      return;
    }

    while (this.skipWhitespace()) {
      const token = this.current;

      if (token.kind === "}") {
        this.position++;
        return;
      }

      if (token.kind !== "at-keyword") {
        this.parseStyleRule(layer);
        continue;
      }

      const name = token.value.toLowerCase();

      this.position++;

      if (CONDITIONAL_RULES.has(name)) {
        this.parseConditional(layer, token.start, name, depth);
      } else if (name === "keyframes") {
        this.parseKeyframes(token.start, depth);
      } else if (name === "font-face") {
        this.parseFontFace(token.start);
      } else {
        const message = `@${name} is not allowed; a layer holds style rules, @media, @supports, @container, @keyframes and @font-face`;

        this.error(token.start, RULE.layer, message);
        this.skipRule();
      }
    }

    this.error(this.here, RULE.syntax, "a block not closed");
  }

  private parseConditional(layer: string, start: number, name: string, depth: number): void {
    const [prelude, isValid] = this.readPrelude();

    if (!this.isAt("{")) {
      this.error(start, RULE.syntax, `@${name} without a block`);
      this.skipRuleEnd();
      return;
    }

    if (!isValid || prelude.every(isWhitespaceToken)) {
      this.error(start, RULE.syntax, `@${name} without a condition, or with a block in it`);
    }

    this.position++;
    this.parseRules(layer, depth + 1);
  }

  private parseKeyframes(start: number, depth: number): void {
    const [prelude, isValid] = this.readPrelude();
    const names = prelude.filter((token) => !isWhitespaceToken(token));
    const isName = names.length === 1 && (names[0].kind === "ident" || names[0].kind === "string");

    if (!isValid || !isName || !this.isAt("{")) {
      this.error(start, RULE.syntax, "@keyframes takes a name and a block");
      this.skipRuleEnd();
      return;
    }

    if (depth > MAX_DEPTH) {
      this.error(start, RULE.syntax, `rules nested more than ${MAX_DEPTH} deep`);
      this.skipBlock();
      return;
    }

    this.position++;

    while (this.skipWhitespace()) {
      const step = this.current;

      if (step.kind === "}") {
        this.position++;
        return;
      }

      const [steps, areStepsValid] = this.readPrelude();

      if (!this.isAt("{")) {
        this.error(step.start, RULE.syntax, "a keyframe without a block");
        this.skipRuleEnd();
        continue;
      }

      if (!areStepsValid || !isKeyframeSelector(steps)) {
        this.error(step.start, RULE.syntax, "a keyframe is from, to or percentages, separated by commas");
      }

      this.parseDeclarations();
    }

    this.error(this.here, RULE.syntax, "a block not closed");
  }

  private parseFontFace(start: number): void {
    const [prelude, isValid] = this.readPrelude();

    if (!this.isAt("{")) {
      this.error(start, RULE.syntax, "@font-face without a block");
      this.skipRuleEnd();
      return;
    }

    if (!isValid || !prelude.every(isWhitespaceToken)) {
      this.error(start, RULE.syntax, "@font-face takes nothing before its block");
    }

    this.parseDeclarations();
  }

  private parseStyleRule(layer: string): void {
    const { start } = this.current;
    const [prelude, isValid] = this.readPrelude();

    if (!this.isAt("{")) {
      this.error(start, RULE.syntax, "a declaration or a selector outside a rule's block");
      this.skipRuleEnd();
      return;
    }

    if (isValid) {
      this.checkSelectors(prelude, layer, start);
    } else {
      this.error(start, RULE.selector, "a selector with a block in it");
    }

    this.parseDeclarations();
  }

  /** A rule's declarations: flat, as Sass writes them; a nested rule would apply where no selector was checked. */
  private parseDeclarations(): void {
    const { start } = this.current;
    const open: CssTokenKindType[] = [];

    this.position++;

    while (!this.isAtEnd) {
      const token = this.current;

      this.position++;

      if (token.kind === "}" && !open.length) {
        return;
      }

      if (token.kind === "{") {
        this.error(token.start, RULE.syntax, "a nested rule or block in declarations: the CSS must be flat");
      } else if (token.kind === "at-keyword") {
        const message = `@${token.value.toLowerCase()} in declarations: the CSS must be flat`;

        this.error(token.start, RULE.syntax, message);
      }

      track(open, token.kind);
    }

    this.error(start, RULE.syntax, "a block not closed");
  }

  private checkSelectors(prelude: ICssToken[], layer: string, start: number): void {
    const attribute = layer === PRESET_LAYER ? "data-preset" : "data-design";

    for (const item of split(prelude, ",")) {
      if (!this.startsWithThemeCompound(item, attribute)) {
        const text = shorten(item.map(textOf).join("").trim());
        const root = `html[${attribute}="${this.theme}"]`;
        const message = `"${text}" does not start with ${root} (html.dark[${attribute}="${this.theme}"] for dark)`;

        this.error(item[0]?.start ?? start, RULE.selector, message);
      }
    }
  }

  /** The first compound selector is html with [data-design="<name>"] at its top: whatever else it holds only narrows it. */
  private startsWithThemeCompound(item: ICssToken[], attribute: string): boolean {
    const tokens = trim(item);
    const [first, second] = tokens;

    if (!isNamed(first, "ident", "html") || (second?.kind === "delim" && second.value === "|")) {
      return false;
    }

    const open: CssTokenKindType[] = [];
    let isFound = false;
    let index = 1;

    while (index < tokens.length) {
      const token = tokens[index];

      if (!open.length && (isWhitespaceToken(token) || (token.kind === "delim" && COMBINATORS.has(token.value)))) {
        break;
      }

      if (!open.length && token.kind === "[") {
        const end = findClose(tokens, index);

        if (end < 0) {
          return false;
        }

        isFound ||= this.isThemeAttribute(tokens.slice(index + 1, end), attribute);
        index = end + 1;
        continue;
      }

      track(open, token.kind);
      index++;
    }

    return isFound;
  }

  /** Exactly [<attribute>="<name>"], the value as a string or an ident, with no flag. */
  private isThemeAttribute(inner: ICssToken[], attribute: string): boolean {
    const parts = inner.filter((token) => !isWhitespaceToken(token));
    const [name, operator, value] = parts;

    return (
      parts.length === 3 &&
      isNamed(name, "ident", attribute) &&
      operator.kind === "delim" &&
      operator.value === "=" &&
      (value.kind === "string" || value.kind === "ident") &&
      value.value === this.theme
    );
  }

  private readPrelude(): [prelude: ICssToken[], isValid: boolean] {
    const prelude: ICssToken[] = [];
    const open: CssTokenKindType[] = [];
    let isValid = true;

    while (!this.isAtEnd) {
      const { kind } = this.current;

      if (!open.length && (kind === "{" || kind === ";" || kind === "}")) {
        break;
      }

      isValid &&= kind !== "{";
      track(open, kind);
      prelude.push(this.current);
      this.position++;
    }

    return [prelude, isValid];
  }

  /** After a rule that failed: past its block or its `;`, or up to the end of the block it stands in. */
  private skipRule(): void {
    this.readPrelude();
    this.skipRuleEnd();
  }

  private skipRuleEnd(): void {
    if (this.isAt("{")) {
      this.skipBlock();
    } else if (this.isAt(";")) {
      this.position++;
    }
  }

  /** From its `{` past its `}`, nested blocks included. */
  private skipBlock(): void {
    const open: CssTokenKindType[] = [];

    this.position++;

    while (!this.isAtEnd) {
      const { kind } = this.current;

      this.position++;

      if (kind === "}" && !open.length) {
        return;
      }

      track(open, kind);
    }
  }

  private skipWhitespace(): boolean {
    while (this.isAt("whitespace")) {
      this.position++;
    }

    return !this.isAtEnd;
  }

  private error(offset: number, rule: RuleNameType, message: string): void {
    this.errors.push({ offset, rule, message });
  }
}

/**
 * Why Site Builder would refuse the theme `theme`'s CSS; none when it takes it, and for empty CSS, which
 * `compileTheme` reports.
 */
export function validateThemeCss(css: string, theme: string, assetsBaseUrl: string | undefined): IThemeCssError[] {
  const bom = css.startsWith(BOM) ? BOM.length : 0;
  const text = css.slice(bom);

  if (LONE_SURROGATE_REGEX.test(text)) {
    return [{ rule: RULE.size, message: "the CSS is not UTF-8 text" }];
  }

  const size = new TextEncoder().encode(text).length;

  if (size > MAX_CSS_BYTES) {
    return [{ rule: RULE.size, message: `the CSS is ${size} bytes, more than ${MAX_CSS_BYTES}` }];
  }

  const errors: IThemeCssError[] = [...text.matchAll(FORBIDDEN_TEXT_REGEX)].map((match) => ({
    offset: match.index + bom,
    rule: RULE.forbidden,
    message: `"${match[0].toLowerCase()}" is not allowed anywhere in the CSS`,
  }));
  const tokens = tokenizeCss(css);

  checkValues(tokens, assetsBaseUrl, errors);
  new ThemeCssParser(tokens, theme, errors).parseStylesheet();

  return errors;
}
