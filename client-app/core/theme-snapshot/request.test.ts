// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Logger } from "@/core/utilities";
import { isThemeForLanguage, readThemeDesign } from "./request";

describe("readThemeDesign", () => {
  const DESIGN = { name: "sb-test", cssUrl: "/api/site-builder/theme/css/abc.css" };

  beforeEach(() => {
    vi.stubGlobal("window", { location: { origin: "https://shop.example" } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    ["left out", {}],
    ["written as null", { light: null, dark: null }],
  ])("takes a design whose presets have no colours and are %s", (_name, preset) => {
    expect(readThemeDesign({ ...DESIGN, preset })).toEqual(
      expect.objectContaining({ preset: { light: {}, dark: {} } }),
    );
  });

  it.each(["classic", "acme-dark"])("takes the bundled design %s", (name) => {
    expect(readThemeDesign({ name, css: null })).toEqual({ name, fonts: [] });
  });

  it.each(["sb-test", "sb-test-draft", "acme--dark", ""])("ignores a design without CSS named '%s'", (name) => {
    const warn = vi.spyOn(Logger, "warn").mockImplementation(() => undefined);

    expect(readThemeDesign({ name })).toBeUndefined();
    expect(warn).toHaveBeenCalledOnce();
  });

  it.each([
    ["another origin without a scheme", "//evil.example/api/site-builder/theme/css/abc.css"],
    ["another origin behind a tab the URL parser drops", "/\t/evil.example/api/site-builder/theme/css/abc.css"],
    ["an absolute URL", "https://evil.example/api/site-builder/theme/css/abc.css"],
    ["another path", "/other/abc.css"],
    ["a step out of the endpoint", "/api/site-builder/theme/css/../abc.css"],
    ["an encoded dot", "/api/site-builder/theme/css/a%2Ecss"],
    ["an encoded slash", "/api/site-builder/theme/css/..%2fabc.css"],
    ["an encoded backslash", "/api/site-builder/theme/css/..%5cabc.css"],
    ["a backslash", "/api/site-builder/theme/css/a\\b.css"],
    ["a list", ["/api/site-builder/theme/css/abc.css"]],
  ])("ignores a design whose CSS URL is or has %s", (_name, cssUrl) => {
    const warn = vi.spyOn(Logger, "warn").mockImplementation(() => undefined);

    expect(readThemeDesign({ ...DESIGN, cssUrl, preset: {} })).toBeUndefined();
    expect(warn).toHaveBeenCalledOnce();
  });
});

describe("the warning on an ignored design", () => {
  const DESIGN = { name: "sb-test", cssUrl: "/api/site-builder/theme/css/abc.css", preset: {} };

  beforeEach(() => {
    vi.stubGlobal("window", { location: { origin: "https://shop.example" } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    ["is not an object", null, "it is not an object"],
    ["has a name of neither kind", { ...DESIGN, name: "ocean" }, "its name is not valid"],
    ["has no preset", { ...DESIGN, preset: undefined }, "its preset is not"],
    [
      "has a color that is not a string",
      { ...DESIGN, preset: { light: { color_primary_500: 1 } } },
      "its preset is not",
    ],
    ["has its CSS elsewhere", { ...DESIGN, cssUrl: "/other/abc.css" }, "its cssUrl is not"],
  ])("gives the reason when it %s", (_name, value, reason) => {
    const warn = vi.spyOn(Logger, "warn").mockImplementation(() => undefined);

    readThemeDesign(value);

    expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining(reason), value);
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
