import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, nextTick } from "vue";
import { Logger } from "@/core/utilities/logger";
import { toAssetUrl } from "@/shared/static-content/custom-sections/urls";
import { BOX_SHADOWS } from "@/ui-kit/constants";
import { publishTheme } from "./published-theme.mock";
import { THEME_SNAPSHOT_LOG_SCOPE } from "./query";
import { addStyleVariables, getGoogleFontsUrl, getThemeFontsCss, setupThemeStyles } from "./styles";
import { useThemeSnapshot } from "./useThemeSnapshot";
import type { IThemeGoogleFont, IThemeStyles } from "./types";
import type { EffectScope } from "vue";

const ASSETS = "https://assets.test/library/";
const addFace = vi.fn();
const deleteFace = vi.fn();
const loadFace = vi.fn(() => Promise.resolve());

class FontFaceStub {
  readonly loaded = loadFace();

  constructor(
    readonly family: string,
    readonly source: string,
    readonly descriptors: FontFaceDescriptors,
  ) {}
}

const styleText = () =>
  [...((document.getElementById("vc-theme-styles") as HTMLStyleElement | null)?.sheet?.cssRules ?? [])]
    .map((rule) => rule.cssText)
    .join("\n");
const fontLinks = () => [...document.head.querySelectorAll<HTMLLinkElement>("link[data-theme-fonts]")];

describe("setupThemeStyles", () => {
  let scope: EffectScope | undefined;

  function setup(styles?: IThemeStyles): void {
    publishTheme({ styles, assetsBaseUrl: ASSETS });
    scope = effectScope();
    scope.run(() => setupThemeStyles(toAssetUrl));
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("FontFace", FontFaceStub);
    Object.defineProperty(document, "fonts", { configurable: true, value: { add: addFace, delete: deleteFace } });
    useThemeSnapshot().setPublished(null);
    useThemeSnapshot().setDraft(undefined);
  });

  afterEach(() => {
    scope?.stop();
    useThemeSnapshot().setPublished(null);
    document.getElementById("vc-theme-styles")?.remove();
    fontLinks().forEach((link) => link.remove());
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sets each token as its custom property on the root", () => {
    setup({ tokens: { vc_radius: "4px", vc_heading_font_weight: "700" } });

    expect(styleText()).toContain(":root");
    expect(styleText()).toContain("--vc-radius: 4px");
    expect(styleText()).toContain("--vc-heading-font-weight: 700");
  });

  it("points a color token at the palette's color, so it follows the dark theme", () => {
    setup({ tokens: { vc_frame_bg_color: "color_body_bg" } });

    expect(styleText()).toContain("--vc-frame-bg-color: var(--color-body-bg)");
  });

  it("ignores a color token whose value is not a palette token", () => {
    setup({ tokens: { vc_frame_bg_color: "#fff;", vc_radius: "4px" } });

    expect(styleText()).toContain("--vc-radius: 4px");
    expect(styleText()).not.toContain("--vc-frame-bg-color");
  });

  it("gives a zero length its unit, as the frame's widths calculate with it", () => {
    setup({ tokens: { vc_frame_header_offset_x: "0", vc_heading_letter_spacing: "0" } });

    expect(styleText()).toContain("--vc-frame-header-offset-x: 0px");
    expect(styleText()).toContain("--vc-heading-letter-spacing: 0;");
  });

  it("ignores a token the storefront does not announce", () => {
    setup({ tokens: { vc_radius: "4px", vc_unknown: "1px" } });

    expect(styleText()).not.toContain("unknown");
  });

  it("gives a font token its family and a fallback, and ignores one whose font the theme lacks", () => {
    setup({
      fonts: [{ source: "google", family: "Open Sans" }],
      tokens: { vc_base_font_family: "Open Sans", vc_heading_font_family: "Roboto" },
    });

    expect(styleText()).toContain('--vc-base-font-family: "Open Sans", sans-serif');
    expect(styleText()).not.toContain("--vc-heading-font-family");
  });

  it("ignores a font whose family is not a plain name, as in a draft edited by hand", () => {
    setup({
      fonts: [
        { source: "google", family: 'Robo"to' },
        { source: "google", family: "Roboto " },
        { source: "file", family: 'Acme"Sans', files: [{ url: `${ASSETS}acme.woff2` }] },
        { source: "google" },
        null,
      ],
      tokens: { vc_base_font_family: 'Robo"to', vc_heading_font_family: 'Acme"Sans' },
    } as unknown as IThemeStyles);

    expect(fontLinks()).toHaveLength(0);
    expect(addFace).not.toHaveBeenCalled();
    expect(styleText()).not.toContain("font-family");
  });

  it("loads a Google font from the address built of its family and weights", () => {
    setup({ fonts: [{ source: "google", family: "Roboto", weights: [700, 400], italic: true }] });

    expect(fontLinks().map((link) => [link.rel, link.href])).toEqual([
      ["stylesheet", "https://fonts.googleapis.com/css2?family=Roboto:ital,wght@0,400;0,700;1,400;1,700&display=swap"],
    ]);
  });

  it("loads a font file from the asset library only", () => {
    setup({
      fonts: [
        {
          source: "file",
          family: "Acme Sans",
          files: [
            { url: `${ASSETS}acme.woff2`, weight: 700, style: "italic" },
            { url: "https://elsewhere.test/acme.woff2" },
            { url: `${ASSETS}../acme.woff2` },
          ],
        },
      ],
    });

    expect(addFace.mock.calls.map(([face]) => face as FontFaceStub)).toEqual([
      expect.objectContaining({
        family: "Acme Sans",
        source: `url("${ASSETS}acme.woff2")`,
        descriptors: { weight: "700", style: "italic", display: "swap" },
      }),
    ]);
    expect(fontLinks()).toHaveLength(0);
  });

  it("ignores a file entry without an address and a weight or style outside the contract", () => {
    setup({
      fonts: [
        {
          source: "file",
          family: "Acme Sans",
          files: [null, { url: 5 }, { url: `${ASSETS}acme.woff2`, weight: "bold", style: "bogus" }],
        },
      ],
    } as unknown as IThemeStyles);

    expect(addFace.mock.calls.map(([face]) => face as FontFaceStub)).toEqual([
      expect.objectContaining({
        source: `url("${ASSETS}acme.woff2")`,
        descriptors: { weight: "400", style: "normal", display: "swap" },
      }),
    ]);
  });

  it("warns when a font file fails to load", async () => {
    vi.spyOn(Logger, "warn").mockImplementation(() => undefined);
    loadFace.mockRejectedValueOnce(new Error("blocked"));
    setup({ fonts: [{ source: "file", family: "Acme Sans", files: [{ url: `${ASSETS}acme.woff2` }] }] });
    await nextTick();

    expect(Logger.warn).toHaveBeenCalledWith(
      `${THEME_SNAPSHOT_LOG_SCOPE} Failed to load the theme font`,
      `${ASSETS}acme.woff2`,
    );
  });

  it("drops every part of every shadow with the shadow none", () => {
    setup({ shadow: "none" });

    Object.entries(BOX_SHADOWS).forEach(([key, parts]) =>
      parts.forEach((_, index) =>
        expect(styleText()).toContain(`--vc-shadow-${key.toLowerCase()}-${index + 1}: 0 0 #0000`),
      ),
    );
  });

  it("doubles the opacity of the classic shadows with the shadow strong", () => {
    setup({ shadow: "strong" });

    expect(styleText()).toContain("--vc-shadow-default-1: 0 1px 3px 0 rgb(0 0 0 / 0.2)");
    expect(styleText()).toContain("--vc-shadow-md-2: 0 2px 4px -2px rgb(from var(--color-additional-950) r g b / 0.2)");
    expect(styleText()).toContain("--vc-shadow-2xl-1: 0 10px 50px 0 rgb(from var(--color-additional-950) r g b / 0.5)");
  });

  it.each([
    ["none", "0 0 #0000"],
    ["strong", "var(--vc-shadow-md-1), var(--vc-shadow-md-2)"],
  ] as const)("sets the shadow %s on the widgets of a design with its own widget shadow", (shadow, value) => {
    setup({ shadow });

    expect(styleText()).toContain(`--vc-widget-shadow: ${value}`);
  });

  it("keeps the fonts in place when the theme changes but its styles do not", async () => {
    const styles = (): IThemeStyles => ({
      fonts: [{ source: "google", family: "Roboto" }],
      tokens: { vc_base_font_family: "Roboto" },
    });
    setup(styles());
    const [link] = fontLinks();

    publishTheme({ styles: styles(), assetsBaseUrl: ASSETS, palette: { light: { color_primary_500: "#111111" } } });
    await nextTick();

    expect(fontLinks()).toHaveLength(1);
    expect(fontLinks()[0]).toBe(link);
  });

  it("keeps the fonts in place when only the tokens change", async () => {
    const fonts = (): IThemeStyles["fonts"] => [
      { source: "google", family: "Roboto" },
      { source: "file", family: "Acme Sans", files: [{ url: `${ASSETS}acme.woff2` }] },
    ];
    setup({ fonts: fonts(), tokens: { vc_radius: "4px" } });
    const [link] = fontLinks();

    publishTheme({ styles: { fonts: fonts(), tokens: { vc_radius: "8px" } }, assetsBaseUrl: ASSETS });
    await nextTick();

    expect(styleText()).toContain("--vc-radius: 8px");
    expect(fontLinks()).toHaveLength(1);
    expect(fontLinks()[0]).toBe(link);
    expect(deleteFace).not.toHaveBeenCalled();
  });

  it("ignores fonts and files that are not lists, as in a theme file edited by hand", () => {
    setup({ fonts: {}, tokens: { vc_radius: "4px" } } as unknown as IThemeStyles);
    expect(styleText()).toContain("--vc-radius: 4px");

    scope?.stop();
    setup({ fonts: [{ source: "file", family: "Acme Sans" }] } as unknown as IThemeStyles);
    expect(addFace).not.toHaveBeenCalled();
  });

  it("replaces the tokens and the fonts of the previous theme", async () => {
    setup({
      fonts: [
        { source: "google", family: "Roboto" },
        { source: "file", family: "Acme Sans", files: [{ url: `${ASSETS}acme.woff2` }] },
      ],
      tokens: { vc_radius: "4px" },
    });

    publishTheme({ styles: { tokens: { vc_button_radius: "8px" } }, assetsBaseUrl: ASSETS });
    await nextTick();

    expect(styleText()).toContain("--vc-button-radius: 8px");
    expect(styleText()).not.toContain("--vc-radius");
    expect(fontLinks()).toHaveLength(0);
    expect(deleteFace).toHaveBeenCalledTimes(1);
  });

  it("adds nothing for a theme without styles", () => {
    setup();

    expect(document.getElementById("vc-theme-styles")).toBeNull();
    expect(fontLinks()).toHaveLength(0);
  });

  it("removes the published styles while the designer's draft has none", async () => {
    setup({ tokens: { vc_radius: "4px" } });

    useThemeSnapshot().setDraft({ styles: null });
    await nextTick();

    expect(document.getElementById("vc-theme-styles")).toBeNull();
  });

  it("shows the designer's draft in place of the published styles", async () => {
    setup({ tokens: { vc_radius: "4px" } });

    useThemeSnapshot().setDraft({ styles: { tokens: { vc_radius: "12px" } } });
    await nextTick();

    expect(styleText()).toContain("--vc-radius: 12px");
  });
});

describe("addStyleVariables", () => {
  it("adds the styles' variables to the given sheet and leaves the page alone", () => {
    const sheet = new CSSStyleSheet();

    addStyleVariables(sheet, { tokens: { vc_radius: "4px" }, shadow: "none" });

    expect([...sheet.cssRules].map((rule) => rule.cssText).join("\n")).toContain("--vc-radius: 4px");
    expect(sheet.cssRules).toHaveLength(1);
    expect(document.getElementById("vc-theme-styles")).toBeNull();
  });

  it("adds no rule for styles that set no variable", () => {
    const sheet = new CSSStyleSheet();

    addStyleVariables(sheet, { tokens: { vc_unknown: "1px" } });

    expect(sheet.cssRules).toHaveLength(0);
  });
});

describe("getThemeFontsCss", () => {
  it("imports the Google fonts first, then gives each font file of the asset library a face", () => {
    const css = getThemeFontsCss(
      {
        fonts: [
          {
            source: "file",
            family: "Acme Sans",
            files: [
              { url: `${ASSETS}acme.woff2`, weight: 700, style: "italic" },
              { url: "https://elsewhere.test/acme.woff2" },
            ],
          },
          { source: "google", family: "Open Sans" },
          { source: "google", family: 'Robo"to' },
        ],
      },
      (url) => toAssetUrl(url, ASSETS),
    );

    expect(css.split("\n")).toEqual([
      '@import url("https://fonts.googleapis.com/css2?family=Open%20Sans:wght@400&display=swap");',
      `@font-face { font-family: "Acme Sans"; src: url("${ASSETS}acme.woff2"); font-weight: 700; ` +
        "font-style: italic; font-display: swap; }",
    ]);
  });
});

describe("getGoogleFontsUrl", () => {
  it("asks for the regular weight when the font names none", () => {
    expect(getGoogleFontsUrl({ source: "google", family: "Open Sans" })).toBe(
      "https://fonts.googleapis.com/css2?family=Open%20Sans:wght@400&display=swap",
    );
  });

  it.each([
    [{ weights: "700" }, "wght@400"],
    [{ weights: ["400&family=X", 0, 450, 700, 1000] }, "wght@700"],
    [{ italic: "true" }, "wght@400"],
  ])("keeps only the weights and italic of the contract from %j", (font, axes) => {
    const url = getGoogleFontsUrl({ source: "google", family: "Roboto", ...font } as unknown as IThemeGoogleFont);

    expect(url).toBe(`https://fonts.googleapis.com/css2?family=Roboto:${axes}&display=swap`);
  });
});
