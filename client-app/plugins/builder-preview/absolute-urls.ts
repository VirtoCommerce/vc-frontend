const CSS_URL_REGEX = /url\(\s*(?:"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|([^"'()\s]+))\s*\)/g;
/** A data URL and a reference into the same document need no address. */
const KEPT_URL_REGEX = /^(?:data:|#|$)/i;

export function toAbsoluteUrl(url: string, base: string): string {
  try {
    return new URL(url, base).href;
  } catch {
    return url;
  }
}

/** The gallery's frame has no address of the storefront's to resolve a relative `url()` against. */
export function toAbsoluteCssUrls(css: string, base: string): string {
  return css.replace(CSS_URL_REGEX, (match, doubleQuoted?: string, singleQuoted?: string, bare?: string) => {
    const url = doubleQuoted ?? singleQuoted ?? bare ?? "";

    return KEPT_URL_REGEX.test(url) || url.includes("\\") ? match : `url("${toAbsoluteUrl(url, base)}")`;
  });
}
