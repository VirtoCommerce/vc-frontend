const REPLACEMENT = 0xfffd;
const MAX_CODE_POINT = 0x10ffff;

/** The character a CSS escape's hex digits stand for: zero, a surrogate or a value past U+10FFFF is U+FFFD. */
export function decodeCssHex(hex: string): string {
  const codePoint = Number.parseInt(hex, 16);
  const isSurrogate = codePoint >= 0xd800 && codePoint <= 0xdfff;
  const isReadable = codePoint > 0 && codePoint <= MAX_CODE_POINT && !isSurrogate;

  return String.fromCodePoint(isReadable ? codePoint : REPLACEMENT);
}
