import { uniqBy } from "lodash-es";
import type { RouteLocationRaw, RouteLocationNormalizedLoaded, RouteLocationNormalized } from "vue-router";

export { appendSuffixToFilename, getLinkAttr } from "@/ui-kit/utilities";

const RETURN_URL_KEYS = ["returnUrl", "ReturnUrl"] as const;

/** The URL of a file in the app's `client-app/assets/images/`, the `uiKit` plugin's `image.resolveFileName`. */
export function getImageUrl(fileName?: string): string {
  return new URL(`../../../assets/images/${fileName}`, import.meta.url).href;
}

/** `null` rather than a throw, so a URL that does not parse is treated like one that is absent. */
function parseUrl(url: string, base: string): URL | null {
  try {
    return new URL(url, base);
  } catch {
    return null;
  }
}

export function getReturnUrlValue(url?: string): string | null {
  const { href } = location;
  const { origin, hostname } = new URL(href);
  const source = url === undefined ? new URL(href) : parseUrl(url, href);

  if (!source) {
    return null;
  }

  // Try each return URL key until we find one
  for (const key of RETURN_URL_KEYS) {
    const returnUrl = source.searchParams.get(key);
    if (returnUrl && parseUrl(returnUrl, origin)?.hostname === hostname) {
      return returnUrl;
    }
  }

  return null;
}

export function buildRedirectUrl(
  route: RouteLocationNormalized,
): { [key in (typeof RETURN_URL_KEYS)[0]]: string } | null {
  if (route.matched.some((r) => r.meta?.redirectable === false)) {
    return null;
  }

  for (const key of RETURN_URL_KEYS) {
    if (route.query && key in route.query) {
      return null;
    }
  }

  return { [RETURN_URL_KEYS[0]]: route.fullPath };
}

export function extractHostname(url: string) {
  let hostname: string;

  // Find & remove protocol (http, ftp, etc.) and get hostname
  if (url.indexOf("://") > -1) {
    hostname = url.split("/")[2];
  } else {
    hostname = url.split("/")[0];
  }

  // Find & remove port number
  hostname = hostname.split(":")[0];

  // Find & remove "?"
  hostname = hostname.split("?")[0];

  return hostname;
}

export function truncate(str: string, length: number): string {
  return str.length > length ? `${str.slice(0, length)}...` : str;
}

export function stringFormat(template: string, ...args: string[]): string {
  return template.replace(/{(\d+)}/g, (match: string, num: number) => args[num] || match);
}

export async function asyncForEach<T>(
  array: T[],
  callbackFn: (value: T, index: number, arr: T[]) => Promise<void>,
): Promise<void> {
  for (let i = 0, l = array.length; i < l; i++) {
    await callbackFn(array[i], i, array);
  }
}

export function extractNumberFromString(str: string): number {
  const regex = /\d+/;
  const match = regex.exec(str);
  return match ? parseInt(match[0]) : 0;
}

export function replaceXFromBeginning(input: string, by: string = "•••• "): string {
  return input.replace(/^X+/, by);
}

const UNSAFE_LINK_PROTOCOLS = new Set(["javascript:", "vbscript:", "data:"]);

/** Blocks only the schemes that run script or load a document, so app links such as `sms:` keep working. */
export function isSafeLinkUrl(url: string): boolean {
  const parsed = parseUrl(url, location.origin);
  return parsed !== null && !UNSAFE_LINK_PROTOCOLS.has(parsed.protocol);
}

export function toSafeLinkUrl(value: unknown): string | undefined {
  const url = toNonEmptyString(value);
  return url && isSafeLinkUrl(url) ? url : undefined;
}

export type UniqByLastIterateeType<T> = keyof T | ((item: T) => unknown);
export function uniqByLast<T>(arr: T[], iteratee: UniqByLastIterateeType<T>): T[] {
  return uniqBy(arr.slice().reverse(), iteratee).reverse();
}

export function getUrlSearchParam(param: string): string | null {
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get(param);
}

export function toCSV(parts?: (string | undefined | null)[], delimiter = ", "): string {
  return (
    parts
      ?.map((part) => (typeof part === "string" ? part.trim() : ""))
      .filter((part) => part !== "")
      .join(delimiter) ?? ""
  );
}

export function isActiveRoute(link: RouteLocationRaw, currentRoute: RouteLocationNormalizedLoaded) {
  if (typeof link === "string") {
    return link === currentRoute.path;
  }

  if (typeof link === "object") {
    if ("name" in link) {
      return (
        link.name === currentRoute.name &&
        JSON.stringify(link.params ?? {}) === JSON.stringify(currentRoute.params ?? {})
      );
    }

    if ("path" in link) {
      return link.path === currentRoute.path;
    }
  }

  return false;
}

export function areStringOrNumberEqual(
  a: string | number | null | undefined,
  b: string | number | null | undefined,
): boolean {
  // assume null and undefined are equal
  if (a == null && b == null) {
    return true;
  }

  return String(a) === String(b);
}

export function preventNonNumberKeyboard(event: KeyboardEvent) {
  const isNumber = /^\d$/.test(event.key);
  if (!isNumber) {
    event.preventDefault();
  }
}

export function preventNonNumberPaste(event: ClipboardEvent) {
  const text = event.clipboardData?.getData("text");
  if (text) {
    const isNumber = /^\d+$/.test(text);
    console.warn("preventNonNumberPaste", { text, isNumber });
    if (!isNumber) {
      event.preventDefault();
    }
  }
}

export function safeDecode(input: string) {
  try {
    return decodeURIComponent(input);
  } catch {
    try {
      return decodeURI(input);
    } catch {
      return input;
    }
  }
}

export function serializeError(error: Error) {
  return {
    name: error.name,
    message: error.message,
    stack: error.stack,
  };
}

export function presetNameToFileName(name: string): string {
  return name.toLowerCase().replaceAll(" ", "-");
}

/** The language part of a culture name, lowercased as culture names compare case-insensitively: `de-DE` → `de`. */
export function getLanguageCode(cultureName: string): string {
  return cultureName.split("-")[0].toLowerCase();
}

/**
 * Turns a web-safe page / file name into a human-friendly label for display.
 * Replaces `_` and `-` separators with spaces, collapses whitespace and upper-cases the
 * first letter while preserving the rest (so acronyms like "ARAS" are not lower-cased).
 * VCST-5274: the storefront breadcrumb showed the raw name verbatim (underscores).
 */
export function humanizeName(name: unknown): string {
  if (typeof name !== "string") {
    return "";
  }
  const text = name.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function isMarkdownWithFrontmatter(content: string): boolean {
  return content.trimStart().startsWith("---");
}

/**
 * Reads a value that is expected to hold a JSON array of strings (a shape several store settings use).
 * Returns the array only when the value is a string parsing to an array whose every item is a string;
 * anything else (missing, not a string, malformed JSON, an object, non-string items) yields `undefined`,
 * so the caller can fall back instead of acting on a half-understood value.
 */
export function parseJsonStringArray(value: unknown): string[] | undefined {
  if (typeof value !== "string" || !value) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(value) as unknown;

    if (Array.isArray(parsed) && parsed.every((item): item is string => typeof item === "string")) {
      return parsed;
    }
  } catch {
    // an unreadable value is treated like an absent one
  }

  return undefined;
}

/**
 * A route query value is a string, `null` or an array of them (`?q=a&q=b`); code expecting one string
 * takes the first entry, and anything that is not a string reads as "".
 */
export function toFirstString(value: unknown): string {
  const first: unknown = Array.isArray(value) ? value[0] : value;

  return typeof first === "string" ? first : "";
}

export function toNonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every((item) => typeof item === "string");
}

/** `promise`'s value, or `undefined` once `timeoutMs` passes first. */
export async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), timeoutMs);
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
