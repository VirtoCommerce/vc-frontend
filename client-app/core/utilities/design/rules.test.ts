import { createRequire } from "node:module";
import postcss from "postcss";
import { describe, expect, it } from "vitest";
import { mediaProblem } from "./rules";
import type { AtRule } from "postcss";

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
