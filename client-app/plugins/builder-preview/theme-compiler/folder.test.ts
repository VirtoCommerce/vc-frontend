import { describe, expect, it } from "vitest";
import { checkThemeFolder, hashSources } from "./folder";

const LIGHT = "assets/presets/sb-test.json";
const INDEX = "designs/sb-test/index.scss";
const CONFIG = "designs/sb-test/design.json";
const STYLES = "designs/sb-test/styles.json";
const FILES = { [LIGHT]: "{}", "assets/presets/sb-test.dark.json": "{}", [INDEX]: "" };

function check(files: Record<string, string>, theme = "sb-test") {
  return checkThemeFolder(theme, { ...FILES, ...files });
}

function rulesOf(files: Record<string, string>) {
  return check(files).violations.map(({ file, rule }) => [file, rule]);
}

describe("hashSources", () => {
  it("hashes path and content, each closed by a NUL, in the UTF-16 order of the paths", async () => {
    // printf 'a.scss\0b\0a_b.scss\0c\0b.json\0{}\0' | shasum -a 256; by locale, `a_b.scss` goes first
    expect(await hashSources({ "a_b.scss": "c", "b.json": "{}", "a.scss": "b" })).toBe(
      "e718498652b26c99e35c05aad4b0a9f0e7623fbc5678cd9ebd1eaa349fb17737",
    );
  });
});

describe("checkThemeFolder", () => {
  it.each(["vc-button.scss", "_mixins.scss", "a_b-1.scss"])("takes the block file %s", (name) => {
    expect(rulesOf({ [`designs/sb-test/blocks/${name}`]: "" })).toEqual([]);
  });

  it.each(["Card.scss", "a--b.scss", "-a.scss", "__a.scss", "a-.scss", "card-draft.scss"])(
    "refuses the block file %s",
    (name) => {
      const path = `designs/sb-test/blocks/${name}`;

      expect(rulesOf({ [path]: "" })).toEqual([[path, "path"]]);
    },
  );

  it("refuses a name with the draft mark", () => {
    expect(check({}, "sb-my-draft").violations).toContainEqual(expect.objectContaining({ rule: "name" }));
  });

  it.each([
    ["a byte order mark", "\uFEFFa{}"],
    ["a NUL", "a{}\0"],
    ["half of a surrogate pair", "/* \uD83D */"],
    ["the mark of a deleted file", '{ "$deleted": true }'],
  ])("refuses a file with %s", (_name, text) => {
    expect(rulesOf({ [INDEX]: text })).toEqual([[INDEX, "content"]]);
  });

  it("takes a whole surrogate pair", () => {
    expect(rulesOf({ [INDEX]: "/* \u{1F600} */" })).toEqual([]);
  });

  it.each([
    "#abc",
    "#AABBCCDD",
    "rgb(1, 2, 3)",
    "rgba(1,2,3,.5)",
    "rgb(1 2 3 / 50%)",
    "hsl(120deg 50% 50%)",
    "HSL(1e2, 5%, 5%)",
  ])("takes the preset colour %s", (color) => {
    const { violations, folder } = check({ [LIGHT]: JSON.stringify({ color_primary_500: color }) });

    expect(violations).toEqual([]);
    expect(folder.preset.light).toEqual({ color_primary_500: color });
  });

  it.each([
    ["color_primary_500", "red"],
    ["color_primary_500", "#12345"],
    ["color_primary_500", "rgb(1 2, 3)"],
    ["color_primary_500", "#fff\n"],
    ["color_primary_500", 5],
    ["--color", "#fff"],
  ])("refuses the preset's %s of %j and leaves it out", (name, value) => {
    const { violations, folder } = check({ [LIGHT]: JSON.stringify({ [name]: value }) });

    expect(violations).toEqual([expect.objectContaining({ file: LIGHT, rule: "preset" })]);
    expect(folder.preset.light).toEqual({});
  });

  it("keeps the fonts of Google Fonts and refuses the others", () => {
    const font = "https://fonts.googleapis.com/css2?family=Lato";
    const fonts = [font, "https://fonts.example.com/css2?family=Lato"];
    const { violations, folder } = check({ [CONFIG]: JSON.stringify({ fonts }) });

    expect(violations).toEqual([expect.objectContaining({ file: CONFIG, rule: "font" })]);
    expect(folder.fonts).toEqual([font]);
  });

  it("refuses fonts that are no list", () => {
    expect(rulesOf({ [CONFIG]: '{ "fonts": "Lato" }' })).toEqual([[CONFIG, "config"]]);
  });

  it("gives the styles as they are", () => {
    const { violations, folder } = check({ [STYLES]: '{ "shadow": "none" }' });

    expect(violations).toEqual([]);
    expect(folder.styles).toEqual({ shadow: "none" });
  });

  it("refuses styles that are no object", () => {
    expect(rulesOf({ [STYLES]: "[]" })).toEqual([[STYLES, "styles"]]);
  });
});
