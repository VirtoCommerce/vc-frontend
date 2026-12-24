// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isThemeForLanguage, readThemeDesign } from "./request";

describe("readThemeDesign", () => {
  const DESIGN = { name: "sb-test", cssUrl: "/api/site-builder/theme/css/abc.css" };

  beforeEach(() => {
    vi.stubGlobal("window", { location: { origin: "https://shop.example" } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ["left out", {}],
    ["written as null", { light: null, dark: null }],
  ])("takes a design whose presets have no colours and are %s", (_name, preset) => {
    expect(readThemeDesign({ ...DESIGN, preset })).toEqual(
      expect.objectContaining({ preset: { light: {}, dark: {} } }),
    );
  });
});

describe("isThemeForLanguage", () => {
  it.each([
    ["the culture in another case", { cultureName: "de-DE" }, "DE-de"],
    ["its bare language", { cultureName: "DE" }, "de-AT"],
    ["the default language served for its language", { cultureName: "en-US", requestedCultureName: "FR" }, "fr-FR"],
  ])("takes %s", (_name, theme, cultureName) => {
    expect(isThemeForLanguage(theme, cultureName)).toBe(true);
  });

  it.each([
    ["the default language served for another language", { cultureName: "en-US", requestedCultureName: "fr" }, "de-DE"],
    ["another culture served for its language", { cultureName: "EN-US", requestedCultureName: "en" }, "en-GB"],
  ])("does not take %s", (_name, theme, cultureName) => {
    expect(isThemeForLanguage(theme, cultureName)).toBe(false);
  });
});
