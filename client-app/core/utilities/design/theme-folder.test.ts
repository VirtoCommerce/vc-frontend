import { describe, expect, it } from "vitest";
import { isBundledDesignName, isThemeFontUrl, isThemeName } from "./theme-folder";

const FONT_PATH = "css2?family=Inter:wght@400;700&display=swap";

describe("isThemeName", () => {
  it.each(["sb-a", "sb-summer-sale-2", `sb-${"a".repeat(37)}`])("takes %s", (name) => {
    expect(isThemeName(name)).toBe(true);
  });

  it.each([
    ["a draft", "sb-summer-draft"],
    ["the bare prefix", "sb-"],
    ["no prefix", "summer"],
    ["upper case", "sb-Summer"],
    ["41 characters", `sb-${"a".repeat(38)}`],
    ["a path", "sb-a/../b"],
    ["a line break at its end", "sb-a\n"],
    ["no string", undefined],
  ])("refuses %s", (_case, name) => {
    expect(isThemeName(name)).toBe(false);
  });
});

describe("isBundledDesignName", () => {
  it.each(["classic", "soft", "acme-dark", "2brand", "sb", "sbrand", "acme-draft", "a".repeat(40)])(
    "takes %s",
    (name) => {
      expect(isBundledDesignName(name)).toBe(true);
    },
  );

  it.each([
    ["a theme's prefix", "sb-dark"],
    ["two hyphens in a row", "acme--dark"],
    ["a hyphen at its end", "acme-"],
    ["a hyphen at its start", "-acme"],
    ["upper case", "Acme"],
    ["an underscore", "acme_dark"],
    ["41 characters", "a".repeat(41)],
    ["a line break at its end", "acme\n"],
    ["an empty name", ""],
    ["no string", undefined],
  ])("refuses %s", (_case, name) => {
    expect(isBundledDesignName(name)).toBe(false);
  });
});

describe("isThemeFontUrl", () => {
  it.each([`https://fonts.googleapis.com/${FONT_PATH}`, `HTTPS://Fonts.GoogleApis.com/${FONT_PATH}`])(
    "takes %s",
    (url) => {
      expect(isThemeFontUrl(url)).toBe(true);
    },
  );

  it.each([
    ["a longer host", `https://fonts.googleapis.com.evil.com/${FONT_PATH}`],
    ["a host that ends alike", `https://evil-fonts.googleapis.com/${FONT_PATH}`],
    ["the host as userinfo", `https://fonts.googleapis.com@evil.com/${FONT_PATH}`],
    ["userinfo before the host", `https://user:pass@fonts.googleapis.com/${FONT_PATH}`],
    ["a port", `https://fonts.googleapis.com:8443/${FONT_PATH}`],
    ["http:", `http://fonts.googleapis.com/${FONT_PATH}`],
    ["no scheme", `//fonts.googleapis.com/${FONT_PATH}`],
    ["a line break", `https://fonts.googleapis.com/css2\n?family=Inter`],
    ["a NUL", `https://fonts.googleapis.com/css2\0`],
    ["a backslash", String.raw`https://fonts.googleapis.com/\evil.com`],
    ["no string", undefined],
  ])("refuses %s", (_case, url) => {
    expect(isThemeFontUrl(url)).toBe(false);
  });
});
