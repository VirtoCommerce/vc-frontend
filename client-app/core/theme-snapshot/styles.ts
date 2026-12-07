import { watch } from "vue";
import { getThemeVariableName, toPaletteVariable } from "@/core/plugins/config.plugin";
import { Logger } from "@/core/utilities/logger";
import { THEME_SNAPSHOT_LOG_SCOPE } from "./query";
import { STYLE_TOKENS } from "./style-tokens";
import { useThemeSnapshot } from "./useThemeSnapshot";
import type { StyleTokenType } from "./style-tokens";
import type { IThemeFileFont, IThemeGoogleFont, IThemeStyles, ThemeFontType } from "./types";

type AssetUrlResolverType = (url: string, assetsBaseUrl: string | undefined) => string | undefined;

const THEME_STYLES_ID = "vc-theme-styles";
const GOOGLE_FONTS_URL = "https://fonts.googleapis.com/css2";
const FAMILY_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9 ]{0,62}[A-Za-z0-9])?$/;
const DEFAULT_FONT_WEIGHT = 400;
/** `none` is invalid inside a shadow list and voids the whole `box-shadow`. */
const NO_SHADOW = "0 0 #0000";

const STRONG_WIDGET_SHADOW = "var(--vc-shadow-md-1), var(--vc-shadow-md-2)";

const black = (alpha: number) => `rgb(0 0 0 / ${alpha})`;
const ink = (alpha: number) => `rgb(from var(--color-additional-950) r g b / ${alpha})`;

/** `shadow-<key>` of the UI kit's Tailwind preset, part by part: the geometry, the colour and its opacity. */
const CLASSIC_SHADOWS: Record<string, [geometry: string, color: (alpha: number) => string, alpha: number][]> = {
  default: [
    ["0 1px 3px 0", black, 0.1],
    ["0 1px 2px -1px", black, 0.1],
  ],
  "0": [
    ["0 1px 3px 0", ink, 0.1],
    ["0 1px 2px -1px", ink, 0.1],
  ],
  sm: [["0 1px 2px 0", ink, 0.05]],
  md: [
    ["0 4px 6px 0", ink, 0.1],
    ["0 2px 4px -2px", ink, 0.1],
  ],
  lg: [
    ["0 6px 15px 0", ink, 0.1],
    ["0 4px 6px -4px", ink, 0.1],
  ],
  xl: [
    ["0 8px 25px 0", ink, 0.1],
    ["0 8px 10px -6px", ink, 0.1],
  ],
  "2xl": [["0 10px 50px 0", ink, 0.25]],
  inner: [["inset 0 2px 4px 0", ink, 0.05]],
};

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

  const scale = Object.entries(CLASSIC_SHADOWS).flatMap(([key, parts]) =>
    parts.map(([geometry, color, alpha], index): [string, string] => [
      `--vc-shadow-${key}-${index + 1}`,
      shadow === "none" ? NO_SHADOW : `${geometry} ${color(alpha * 2)}`,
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
    // Values come from the backend, so they are set one by one and never parsed as stylesheet text.
    const rule = sheet.cssRules[sheet.insertRule(":root {}")] as CSSStyleRule;
    variables.forEach(([name, value]) => rule.style.setProperty(name, value));
  }
}

function writeGoogleFonts(fonts: IThemeGoogleFont[]): void {
  document.head.querySelectorAll("link[data-theme-fonts]").forEach((link) => link.remove());

  for (const font of fonts) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = getGoogleFontsUrl(font);
    link.dataset.themeFonts = "";
    link.addEventListener(
      "error",
      () => Logger.warn(`${THEME_SNAPSHOT_LOG_SCOPE} Failed to load the theme font`, link.href),
      { once: true },
    );
    document.head.append(link);
  }
}

function createFontFaces({ family, files }: IThemeFileFont, resolveUrl: (url: string) => string | undefined) {
  return asList(files)
    .filter((file) => typeof file?.url === "string")
    .flatMap(({ url, weight, style }) => {
      const href = resolveUrl(url);

      if (!href) {
        return [];
      }

      const face = new FontFace(family, `url("${href}")`, {
        weight: String(isFontWeight(weight) ? weight : DEFAULT_FONT_WEIGHT),
        style: style === "italic" ? style : "normal",
        display: "swap",
      });
      face.loaded.catch(() => Logger.warn(`${THEME_SNAPSHOT_LOG_SCOPE} Failed to load the theme font`, href));

      return [face];
    });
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
    const fonts = getFonts(styles);

    writeGoogleFonts(fonts.filter((font) => font.source === "google"));

    faces.forEach((face) => document.fonts.delete(face));
    faces = fonts
      .filter((font) => font.source === "file")
      .flatMap((font) => createFontFaces(font, (url) => toAssetUrl(url, assetsBaseUrl)));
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
