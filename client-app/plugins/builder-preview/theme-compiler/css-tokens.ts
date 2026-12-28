// CSS Syntax 3 tokens, read as Site Builder's `CssTokenizer` reads a theme's CSS, so that the preview refuses what
// the server refuses.

export type CssTokenKindType =
  | "ident"
  | "function"
  | "at-keyword"
  | "hash"
  | "string"
  | "bad-string"
  | "url"
  | "bad-url"
  | "delim"
  | "number"
  | "percentage"
  | "dimension"
  | "whitespace"
  | "cdo"
  | "cdc"
  | ":"
  | ";"
  | ","
  | "["
  | "]"
  | "("
  | ")"
  | "{"
  | "}";

export interface ICssToken {
  kind: CssTokenKindType;
  /** A name's or a string's text with its escapes read; a function's name without its `(`. */
  value: string;
  /** Where the token starts in the CSS as given. */
  start: number;
}

export const BOM = "\uFEFF";

const REPLACEMENT = "\uFFFD";
const MAX_ESCAPE_HEX_DIGITS = 6;
const MAX_CODE_POINT = 0x10ffff;
/** With the `u` flag, only a surrogate without its pair, which UTF-8 cannot hold. */
const LONE_SURROGATE_REGEX = /\p{Surrogate}/u;
const PREPROCESS_REGEX = /\r\n?|\f|\0/g;
const PUNCTUATION: ReadonlySet<string> = new Set(["(", ")", "[", "]", "{", "}", ",", ":", ";"]);
const LETTER_REGEX = /^[a-z_]$/i;
const HEX_DIGIT_REGEX = /^[\da-f]$/i;

export function isUtf8Text(text: string): boolean {
  return !LONE_SURROGATE_REGEX.test(text);
}

function isWhitespace(char: string): boolean {
  return char === "\n" || char === "\t" || char === " ";
}

function isDigit(char: string): boolean {
  return char >= "0" && char <= "9";
}

function isIdentStart(char: string): boolean {
  return LETTER_REGEX.test(char) || char >= "\u0080";
}

function isIdentChar(char: string): boolean {
  return isIdentStart(char) || isDigit(char) || char === "-";
}

/** `""` is the end of the input: NUL is read as U+FFFD before. */
function isValidEscape(first: string, second: string): boolean {
  return first === "\\" && second !== "\n" && second !== "";
}

function isNonPrintable(char: string): boolean {
  const code = char.codePointAt(0);

  if (code === undefined) {
    return false;
  }

  return code <= 0x08 || code === 0x0b || (code >= 0x0e && code <= 0x1f) || code === 0x7f;
}

function isQuote(char: string): boolean {
  return char === '"' || char === "'";
}

/** As the server reads the CSS: no BOM, every line break as `\n`, NUL as U+FFFD; and where each dropped character was. */
function preprocess(css: string): [text: string, dropped: number[]] {
  const bom = css.startsWith(BOM) ? BOM.length : 0;
  const dropped: number[] = bom ? [0] : [];
  const text = css.slice(bom).replace(PREPROCESS_REGEX, (match: string, offset: number) => {
    if (match === "\r\n") {
      dropped.push(offset + bom - dropped.length);
    }

    return match === "\0" ? REPLACEMENT : "\n";
  });

  return [text, dropped];
}

class CssReader {
  private position = 0;
  /** Where the token being read starts. */
  private start = 0;

  constructor(private readonly text: string) {}

  /** The next token, its start in the preprocessed text; `undefined` at the end. */
  read(): ICssToken | undefined {
    this.skipComments();

    this.start = this.position;

    if (this.isAtEnd()) {
      return undefined;
    }

    const current = this.text[this.start];

    if (isWhitespace(current)) {
      this.skipWhitespace();
      return this.token("whitespace", " ");
    }

    if (isQuote(current)) {
      this.position++;
      return this.readString(current);
    }

    if (PUNCTUATION.has(current)) {
      this.position++;
      return this.token(current as CssTokenKindType, current);
    }

    if (this.consume("<!--")) {
      return this.token("cdo", "<!--");
    }

    return this.consume("-->") ? this.token("cdc", "-->") : this.readNameNumberOrDelim();
  }

  private token(kind: CssTokenKindType, value: string): ICssToken {
    return { kind, value, start: this.start };
  }

  private readNameNumberOrDelim(): ICssToken {
    if (this.startsNumber(0)) {
      return this.readNumeric();
    }

    if (this.startsIdentSequence(0)) {
      return this.readIdentLike();
    }

    const current = this.text[this.position++];

    if (current === "#" && (isIdentChar(this.peek(0)) || this.startsEscape(0))) {
      return this.token("hash", this.readIdentSequence());
    }

    return current === "@" && this.startsIdentSequence(0)
      ? this.token("at-keyword", this.readIdentSequence())
      : this.token("delim", current);
  }

  private peek(offset: number): string {
    return this.text[this.position + offset] ?? "";
  }

  private isAtEnd(): boolean {
    return this.position >= this.text.length;
  }

  private consume(sequence: string): boolean {
    if (!this.text.startsWith(sequence, this.position)) {
      return false;
    }

    this.position += sequence.length;
    return true;
  }

  private skipComments(): void {
    while (this.consume("/*")) {
      const end = this.text.indexOf("*/", this.position);

      this.position = end < 0 ? this.text.length : end;
      this.consume("*/");
    }
  }

  private readString(ending: string): ICssToken {
    let value = "";

    while (!this.isAtEnd()) {
      const current = this.text[this.position];

      if (current === ending) {
        this.position++;
        return this.token("string", value);
      }

      if (current === "\n") {
        return this.token("bad-string", value);
      }

      this.position++;

      if (current !== "\\") {
        value += current;
      } else if (this.peek(0) === "\n") {
        this.position++;
      } else if (!this.isAtEnd()) {
        value += this.readEscape();
      }
    }

    return this.token("string", value);
  }

  private readIdentLike(): ICssToken {
    const name = this.readIdentSequence();

    if (name.toLowerCase() === "url" && this.peek(0) === "(") {
      this.position++;

      while (isWhitespace(this.peek(0)) && isWhitespace(this.peek(1))) {
        this.position++;
      }

      const next = isWhitespace(this.peek(0)) ? this.peek(1) : this.peek(0);

      return isQuote(next) ? this.token("function", name) : this.readUrl();
    }

    if (this.peek(0) === "(") {
      this.position++;
      return this.token("function", name);
    }

    return this.token("ident", name);
  }

  private readUrl(): ICssToken {
    let value = "";

    this.skipWhitespace();

    while (!this.isAtEnd()) {
      const current = this.text[this.position++];

      if (current === ")") {
        return this.token("url", value);
      }

      if (isWhitespace(current)) {
        this.skipWhitespace();

        if (this.isAtEnd() || this.peek(0) === ")") {
          this.position = Math.min(this.position + 1, this.text.length);
          return this.token("url", value);
        }

        return this.readBadUrl(value);
      }

      const char = this.readUrlChar(current);

      if (char === undefined) {
        return this.readBadUrl(value);
      }

      value += char;
    }

    return this.token("url", value);
  }

  /** `undefined` for what makes the URL a bad one. */
  private readUrlChar(current: string): string | undefined {
    if (isQuote(current) || current === "(" || isNonPrintable(current)) {
      return undefined;
    }

    if (current !== "\\") {
      return current;
    }

    return isValidEscape(current, this.peek(0)) ? this.readEscape() : undefined;
  }

  private readBadUrl(value: string): ICssToken {
    while (!this.isAtEnd()) {
      const current = this.text[this.position++];

      if (current === ")") {
        break;
      }

      if (current === "\\" && isValidEscape(current, this.peek(0))) {
        this.readEscape();
      }
    }

    return this.token("bad-url", value);
  }

  private readNumeric(): ICssToken {
    const number = this.readNumber();

    if (this.startsIdentSequence(0)) {
      return this.token("dimension", number + this.readIdentSequence());
    }

    if (this.peek(0) === "%") {
      this.position++;
      return this.token("percentage", `${number}%`);
    }

    return this.token("number", number);
  }

  private readNumber(): string {
    const start = this.position;

    this.skipSign();
    this.skipDigits();

    if (this.peek(0) === "." && isDigit(this.peek(1))) {
      this.position++;
      this.skipDigits();
    }

    if ((this.peek(0) === "e" || this.peek(0) === "E") && this.startsInteger(1)) {
      this.position++;
      this.skipSign();
      this.skipDigits();
    }

    return this.text.slice(start, this.position);
  }

  private readIdentSequence(): string {
    let value = "";

    while (!this.isAtEnd()) {
      const current = this.peek(0);

      if (isIdentChar(current)) {
        value += current;
        this.position++;
      } else if (isValidEscape(current, this.peek(1))) {
        this.position++;
        value += this.readEscape();
      } else {
        break;
      }
    }

    return value;
  }

  /** After the `\`: up to six hex digits and one whitespace, or the character itself. */
  private readEscape(): string {
    if (this.isAtEnd()) {
      return REPLACEMENT;
    }

    if (!HEX_DIGIT_REGEX.test(this.peek(0))) {
      return this.text[this.position++];
    }

    const start = this.position;

    while (this.position - start < MAX_ESCAPE_HEX_DIGITS && HEX_DIGIT_REGEX.test(this.peek(0))) {
      this.position++;
    }

    const codePoint = Number.parseInt(this.text.slice(start, this.position), 16);

    if (isWhitespace(this.peek(0))) {
      this.position++;
    }

    const isSurrogate = codePoint >= 0xd800 && codePoint <= 0xdfff;

    return codePoint === 0 || codePoint > MAX_CODE_POINT || isSurrogate ? REPLACEMENT : String.fromCodePoint(codePoint);
  }

  private startsNumber(offset: number): boolean {
    const sign = this.peek(offset) === "+" || this.peek(offset) === "-";

    return this.startsUnsignedNumber(sign ? offset + 1 : offset);
  }

  private startsUnsignedNumber(offset: number): boolean {
    return this.peek(offset) === "." ? isDigit(this.peek(offset + 1)) : isDigit(this.peek(offset));
  }

  private startsInteger(offset: number): boolean {
    const sign = this.peek(offset) === "+" || this.peek(offset) === "-";

    return isDigit(this.peek(sign ? offset + 1 : offset));
  }

  private startsIdentSequence(offset: number): boolean {
    const first = this.peek(offset);

    if (first === "-") {
      const second = this.peek(offset + 1);

      return isIdentStart(second) || second === "-" || this.startsEscape(offset + 1);
    }

    return first === "\\" ? this.startsEscape(offset) : isIdentStart(first);
  }

  private startsEscape(offset: number): boolean {
    return isValidEscape(this.peek(offset), this.peek(offset + 1));
  }

  private skipSign(): void {
    if (this.peek(0) === "+" || this.peek(0) === "-") {
      this.position++;
    }
  }

  private skipWhitespace(): void {
    while (isWhitespace(this.peek(0))) {
      this.position++;
    }
  }

  private skipDigits(): void {
    while (isDigit(this.peek(0))) {
      this.position++;
    }
  }
}

/** The CSS's tokens, comments left out, each at its start in `css`. */
export function tokenizeCss(css: string): ICssToken[] {
  const [text, dropped] = preprocess(css);
  const reader = new CssReader(text);
  const tokens: ICssToken[] = [];
  let shift = 0;

  for (let token = reader.read(); token; token = reader.read()) {
    while (shift < dropped.length && dropped[shift] <= token.start) {
      shift++;
    }

    tokens.push({ ...token, start: token.start + shift });
  }

  return tokens;
}
