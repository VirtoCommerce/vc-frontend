import { describe, expect, it, vi } from "vitest";
import { getThemeCatalog } from "./theme-catalog";

vi.mock("@/assets/presets", () => ({
  presets: { default: { color_primary_500: "#fork" } },
  darkPresets: { default: { color_primary_500: "#fork-dark" } },
}));

describe("getThemeCatalog", () => {
  it.each(["classic", "soft"])("starts a design based on %s from the storefront's own default preset", (design) => {
    const files = getThemeCatalog().examples[design];

    expect(JSON.parse(files["assets/presets/sb-example.json"])).toEqual({ color_primary_500: "#fork" });
    expect(JSON.parse(files["assets/presets/sb-example.dark.json"])).toEqual({ color_primary_500: "#fork-dark" });
  });
});
