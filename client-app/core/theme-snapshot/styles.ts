import { watch } from "vue";
import { getThemeVariableName, toPaletteVariable } from "@/core/plugins/config.plugin";
import { replaceStylesheetLinks } from "@/core/utilities/design";
import { THEME_FONTS_PREFIX } from "@/core/utilities/design/theme-folder";
import { Logger } from "@/core/utilities/logger";
import { BOX_SHADOWS } from "@/ui-kit/constants";
import { THEME_SNAPSHOT_LOG_SCOPE } from "./query";
import { STYLE_TOKENS } from "./style-tokens";
import { useThemeSnapshot } from "./useThemeSnapshot";
import type { StyleTokenType } from "./style-tokens";
import type { IThemeFileFont, IThemeGoogleFont, IThemeStyles, ThemeFontType } from "./types";

type AssetUrlResolverType = (url: string, assetsBaseUrl: string | undefined) => string | undefined;

export const THEME_STYLES_ID = "vc-theme-styles";
export const THEME_FONTS_ATTRIBUTE = "data-theme-fonts";
const GOOGLE_FONTS_URL = `${THEME_FONTS_PREFIX}css2`;
const FAMILY_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9 ]{0,62}[A-Za-z0-9])?$/;
const DEFAULT_FONT_WEIGHT = 400;
const FONT_LOAD_WARNING = `${THEME_SNAPSHOT_LOG_SCOPE} Failed to load the theme font`;
/** `none` is invalid inside a shadow list and voids the whole `box-shadow`. */
const NO_SHADOW = "0 0 #0000";

const STRONG_WIDGET_SHADOW = "var(--vc-shadow-md-1), var(--vc-shadow-md-2)";

/** A theme file edited by hand may hold anything. */
function asList<T>(value: T[] | undefined): T[] {
  return Array.isArray(value) ? value : [];
}

function isFontWeight(value: unknown): value is number {
  return typeof value === "number" && value >= 100 && value <= 900 && value % 100 === 0;
}

function getFonts(styles: IThemeStyles | undefined): ThemeFontType[] {
  return asList(styles?.fonts).filter((font) => typeof font?.family === "string" && FAMILY_REGEX.test(font.family));
}

/** The Google fonts' stylesheets, and the fonts whose files the theme names. */
function splitFonts(styles: IThemeStyles | undefined): { hrefs: string[]; fileFonts: IThemeFileFont[] } {
  const fonts = getFonts(styles);

  return {
    hrefs: fonts.filter((font) => font.source === "google").map(getGoogleFontsUrl),
    fileFonts: fonts.filter((font) => font.source === "file"),
  };
}

/** Built here from a family and weights, so a theme never names a stylesheet. */
export function getGoogleFontsUrl({ family, weights, italic }: IThemeGoogleFont): string {
  const valid = asList(weights).filter(isFontWeight);
  const sorted = [...new Set(valid.length ? valid : [DEFAULT_FONT_WEIGHT])].sort((a, b) => a - b);
  const styles = [0, 1].flatMap((style) => sorted.map((weight) => `${style},${weight}`));
  const axes = italic === true ? `ital,wght@${styles.join(";")}` : `wght@${sorted.join(";")}`;

  return `${GOOGLE_FONTS_URL}?family=${encodeURIComponent(family)}:${axes}&display=swap`;
}

function getShadowVariables(shadow: IThemeStyles["shadow"]): [name: string, value: string][] {
  if (shadow !== "none" && shadow !== "strong") {
    return [];
  }

  const scale = Object.entries(BOX_SHADOWS).flatMap(([key, parts]) =>
    parts.map(([geometry, color, alpha], index): [string, string] => [
      `--vc-shadow-${key.toLowerCase()}-${index + 1}`,
      shadow === "none" ? NO_SHADOW : `${geometry} rgb(${color} / ${alpha * 2})`,
    ]),
  );

  // A design may give VcWidget a shadow of its own, outside the scale.
  return [...scale, ["--vc-widget-shadow", shadow === "none" ? NO_SHADOW : STRONG_WIDGET_SHADOW]];
}

function toTokenValue(type: StyleTokenType, value: string, families: Set<string>): string | undefined {
  switch (type) {
    case "font":
      return families.has(value) ? `"${value}", sans-serif` : undefined;
    case "color":
      return toPaletteVariable(value);
    case "length":
      // The frame's widths calculate with it, and a bare zero is a number there.
      return value === "0" ? "0px" : value;
    default:
      return value;
  }
}

function getVariables({ tokens, shadow }: IThemeStyles, fonts: ThemeFontType[]): [name: string, value: string][] {
  const families = new Set(fonts.map(({ family }) => family));
  const variables = Object.entries(tokens ?? {}).flatMap(([token, value]): [string, string][] => {
    const tokenValue = Object.hasOwn(STYLE_TOKENS, token)
      ? toTokenValue(STYLE_TOKENS[token].type, value, families)
      : undefined;

    return tokenValue === undefined ? [] : [[getThemeVariableName(token), tokenValue]];
  });

  return [...variables, ...getShadowVariables(shadow)];
}

/** Unlayered, so it wins over a design's tokens, which are in `@layer theme`. */
function writeVariables(variables: [name: string, value: string][]): void {
  document.getElementById(THEME_STYLES_ID)?.remove();

  if (!variables.length) {
    return;
  }

  const styleElement = document.createElement("style");
  styleElement.id = THEME_STYLES_ID;
  document.head.append(styleElement);

  const { sheet } = styleElement;

  if (sheet) {
    addVariables(sheet, variables);
  }
}

function addVariables(sheet: CSSStyleSheet, variables: [name: string, value: string][]): void {
  // Values come from the backend, so they are set one by one and never parsed as stylesheet text.
  const rule = sheet.cssRules[sheet.insertRule(":root {}", sheet.cssRules.length)] as CSSStyleRule;
  variables.forEach(([name, value]) => rule.style.setProperty(name, value));
}

/** The styles' variables under `:root`, as the storefront writes them; nothing when they set none. */
export function addStyleVariables(sheet: CSSStyleSheet, styles: IThemeStyles): void {
  const variables = getVariables(styles, getFonts(styles));

  if (variables.length) {
    addVariables(sheet, variables);
  }
}

/** A font's files the asset library holds: their addresses, weights and styles. */
function getFontFiles({ files }: IThemeFileFont, resolveUrl: (url: string) => string | undefined) {
  return asList(files)
    .filter((file) => typeof file?.url === "string")
    .flatMap(({ url, weight, style }) => {
      const href = resolveUrl(url);

      if (!href) {
        return [];
      }

      return [
        {
          href,
          weight: String(isFontWeight(weight) ? weight : DEFAULT_FONT_WEIGHT),
          style: style === "italic" ? style : "normal",
        },
      ];
    });
}

function createFontFaces(font: IThemeFileFont, resolveUrl: (url: string) => string | undefined) {
  return getFontFiles(font, resolveUrl).map(({ href, weight, style }) => {
    const face = new FontFace(font.family, `url("${href}")`, { weight, style, display: "swap" });
    face.loaded.catch(() => Logger.warn(FONT_LOAD_WARNING, href));

    return face;
  });
}

/**
 * The styles' fonts, as the storefront loads them: `hrefs` are the Google fonts' stylesheets, and `css` holds an
 * `@font-face` of each font file the asset library holds. A family is checked by name and an address by
 * `resolveUrl`, as for the storefront's own fonts.
 */
export function getThemeFonts(
  styles: IThemeStyles,
  resolveUrl: (url: string) => string | undefined,
): { hrefs: string[]; css: string } {
  const { hrefs, fileFonts } = splitFonts(styles);
  const faces = fileFonts.flatMap((font) =>
    getFontFiles(font, resolveUrl).map(
      ({ href, weight, style }) =>
        `@font-face { font-family: "${font.family}"; src: url("${href}"); font-weight: ${weight}; ` +
        `font-style: ${style}; font-display: swap; }`,
    ),
  );

  return { hrefs, css: faces.join("\n") };
}

function applyVariables(styles: IThemeStyles | undefined): void {
  writeVariables(styles ? getVariables(styles, getFonts(styles)) : []);
}

/**
 * White-labeling has none of the theme's styles, so they apply with any preset.
 * `toAssetUrl` is the custom sections' check: a font file loads from the asset library only.
 */
export function setupThemeStyles(toAssetUrl: AssetUrlResolverType): void {
  const { theme } = useThemeSnapshot();
  let faces: FontFace[] = [];

  function applyFonts(styles: IThemeStyles | undefined, assetsBaseUrl: string | undefined): void {
    const { hrefs, fileFonts } = splitFonts(styles);

    replaceStylesheetLinks(THEME_FONTS_ATTRIBUTE, hrefs, FONT_LOAD_WARNING);

    faces.forEach((face) => document.fonts.delete(face));
    faces = fileFonts.flatMap((font) => createFontFaces(font, (url) => toAssetUrl(url, assetsBaseUrl)));
    faces.forEach((face) => document.fonts.add(face));
  }

  // By value: each draft is a new copy. The fonts have a key of their own, as fonts loaded again flash the fallback.
  watch(
    () => JSON.stringify(theme.value?.styles),
    () => applyVariables(theme.value?.styles),
    { immediate: true },
  );
  watch(
    () => JSON.stringify([theme.value?.styles?.fonts, theme.value?.assetsBaseUrl]),
    () => applyFonts(theme.value?.styles, theme.value?.assetsBaseUrl),
    { immediate: true },
  );
}
