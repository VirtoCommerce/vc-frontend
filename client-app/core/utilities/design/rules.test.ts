import { createRequire } from "node:module";
import postcss from "postcss";
import { describe, expect, it } from "vitest";
import { declarationProblem, mediaProblem, readColorSemantics } from "./rules";
import type { AtRule, Declaration } from "postcss";

const { isPrintOnly } = createRequire(import.meta.url)("../../../../postcss.sfc-layers.cjs") as {
  isPrintOnly: (node: AtRule) => boolean;
};

describe("mediaProblem", () => {
  it.each([
    ["print", "print"],
    ["only PRINT and (min-width: 1px)", "print"],
    ["print, print and (color)", "print"],
    ["print, screen", undefined],
    ["not print", undefined],
    ["screen", undefined],
    ["(prefers-color-scheme: dark)", "os-theme"],
  ])("finds %s: %s, and reads print as the build does", (params, problem) => {
    expect(mediaProblem(params)).toBe(problem);
    expect(isPrintOnly(postcss.atRule({ name: "media", params }))).toBe(problem === "print");
  });
});

describe("readColorSemantics", () => {
  it.each([
    ["several on one line", ":root { --a-color: red; --b-color: blue }", ["--a-color", "--b-color"]],
    [
      "indented and nested ones",
      ":root {\n\t--a-color: red;\n  .x {\n    --b-color: blue;\n  }\n  --c-color: tan;\n}",
      ["--a-color", "--b-color", "--c-color"],
    ],
    [
      "none commented out",
      ":root {\n  // --a-color: red;\n  /*\n  --b-color: red;\n  */\n  --c-color: tan; // --d-color: red;\n}",
      ["--c-color"],
    ],
    ["none that is only read", ":root {\n  --a-color: var(\n    --b-color, var(--c-color));\n}", ["--a-color"]],
  ])("finds %s", (_case, scss, names) => {
    expect([...readColorSemantics(scss)]).toEqual(names);
  });
});

describe("declarationProblem", () => {
  it("throws on a selector it cannot read instead of passing its declaration", () => {
    const rule = postcss.rule({
      selector: ".a[b",
      nodes: [postcss.decl({ prop: "color", value: "var(--link-color)" })],
    });
    const check = () =>
      declarationProblem(
        rule.first as Declaration,
        { kind: "preset", name: "mercury" },
        new Set(),
        new Set(["--link-color"]),
        new Set(),
      );

    expect(check).toThrow();
  });
});
