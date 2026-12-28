import { describe, expect, it } from "vitest";
import { checkThemeFolder, hashSources } from "./folder";

const LIGHT = "assets/presets/sb-test.json";
const INDEX = "designs/sb-test/index.scss";
const FILES = { [LIGHT]: "{}", "assets/presets/sb-test.dark.json": "{}", [INDEX]: "" };

function check(files: Record<string, string>, theme = "sb-test") {
  return checkThemeFolder(theme, { ...FILES, ...files });
}

function rulesOf(files: Record<string, string>) {
  return check(files).violations.map(({ file, rule }) => [file, rule]);
}

describe("hashSources", () => {
  it("hashes path and content, each closed by a NUL, in the order of the paths", async () => {
    // printf 'a.scss\0b\0b.json\0{}\0' | shasum -a 256
    expect(await hashSources({ "b.json": "{}", "a.scss": "b" })).toBe(
      "0ae24b2346eaf90e33d2e6b798de4ba6b55f44b824fdfe09d1dac3c773da656b",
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
});
