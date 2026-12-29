import { describe, expect, it, vi } from "vitest";
import { getThemeCatalog } from "./theme-catalog";

vi.mock("@/assets/presets", () => ({
  presets: { default: { color_primary_500: "#fork" } },
  darkPresets: { default: { color_primary_500: "#fork-dark" } },
}));

const { GOOGLE_FONT, customFonts } = vi.hoisted(() => {
  const googleFont = "https://fonts.googleapis.com/css2?family=Lora";
  const fonts = ["/fonts/brand.css", googleFont, "https://fonts.test/brand.css"];

  return { GOOGLE_FONT: googleFont, customFonts: { classic: fonts, soft: fonts } };
});

vi.mock("@/designs/custom-fonts", () => ({ customFonts }));

vi.mock("@/core/utilities/design", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  BUNDLED_DESIGNS: ["classic", "acme--dark", "soft", "sb-dark"],
}));

const warn = vi.hoisted(() => vi.fn());

vi.mock("@/core/utilities/logger", () => ({ Logger: { warn } }));

describe("getThemeCatalog", () => {
  it("leaves out the designs Site Builder refuses by name and warns of them once", async () => {
    vi.resetModules();
    const catalog = await import("./theme-catalog");
    catalog.getThemeCatalog();
    const { designs, examples } = catalog.getThemeCatalog();

    expect(designs).toEqual(["classic", "soft"]);
    expect(Object.keys(examples)).toEqual(["classic", "soft"]);
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/acme--dark, sb-dark\. A name is lowercase words/),
    );
  });

  it.each(["classic", "soft"])("starts a design based on %s from the storefront's own default preset", (design) => {
    const files = getThemeCatalog().examples[design];

    expect(JSON.parse(files["assets/presets/sb-example.json"])).toEqual({ color_primary_500: "#fork" });
    expect(JSON.parse(files["assets/presets/sb-example.dark.json"])).toEqual({ color_primary_500: "#fork-dark" });
  });

  it.each(["classic", "soft"])("starts a design based on %s with only the fonts a theme may list", (design) => {
    const files = getThemeCatalog().examples[design];

    expect(JSON.parse(files["designs/sb-example/design.json"])).toEqual({ fonts: [GOOGLE_FONT] });
  });
});
