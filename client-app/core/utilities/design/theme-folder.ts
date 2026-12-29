// A theme made in Site Builder: its name, its files and where its CSS may go.

const THEME_NAME = /^sb-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const THEME_NAME_MAX_LENGTH = 40;
/** Site Builder's storage marks a draft by it in a file's name. */
export const DRAFT_MARKER = "-draft";
const GOOGLE_FONTS_HOST = "fonts.googleapis.com";
/** Site Builder's font rule: Google Fonts only; an asset library font goes in an `@font-face` of the design. */
export const THEME_FONTS_PREFIX = `https://${GOOGLE_FONTS_HOST}/`;
const URL_NOISE = /[\p{Cc}\\]/u;

export const THEME_LAYER = "theme";
export const KIT_LAYER = "vc.design.kit";
export const APP_LAYER = "vc.design.app";
export const PRESET_LAYER = "vc.preset";
/** The layers a theme's rules may sit in; the storefront's own stylesheet declares their order. */
export const THEME_LAYERS: readonly string[] = [THEME_LAYER, KIT_LAYER, APP_LAYER, PRESET_LAYER];

export interface IThemeFiles {
  preset: string;
  darkPreset: string;
  /** Optional: the preset's own rules, in `vc.preset`. */
  presetStyles: string;
  index: string;
  /** `design.json`: `{ "fonts": [...] }` */
  config: string;
  /** Optional: `styles.json`, the design's fonts and basic styles in the store's `config/styles.json` shape. */
  styles: string;
  tokens: string;
  /** The folder of the block files, `*.scss` only. */
  blocks: string;
  /** The folder of the blocks' dark files, `*.scss` only. */
  dark: string;
}

/**
 * `sb-` and lowercase words joined by `-`, without `-draft`. A bundled design's folder must not start with `sb-`, so
 * that no theme takes its name; no check enforces it in a fork.
 */
export function isThemeName(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= THEME_NAME_MAX_LENGTH &&
    THEME_NAME.test(value) &&
    !value.includes(DRAFT_MARKER)
  );
}

/** A stylesheet URL a theme's `design.json` may list, as Site Builder admits it. */
export function isThemeFontUrl(value: unknown): value is string {
  if (typeof value !== "string" || URL_NOISE.test(value) || !value.toLowerCase().startsWith(THEME_FONTS_PREFIX)) {
    return false;
  }

  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" && url.hostname === GOOGLE_FONTS_HOST && !url.port && !url.username && !url.password
    );
  } catch {
    return false;
  }
}

/** The paths of a theme's files in its folder, which mirrors `client-app/`. */
export function getThemeFiles(theme: string): IThemeFiles {
  return {
    preset: `assets/presets/${theme}.json`,
    darkPreset: `assets/presets/${theme}.dark.json`,
    presetStyles: `assets/presets/${theme}.scss`,
    index: `designs/${theme}/index.scss`,
    config: `designs/${theme}/design.json`,
    styles: `designs/${theme}/styles.json`,
    tokens: `designs/${theme}/_tokens.scss`,
    blocks: `designs/${theme}/blocks/`,
    dark: `designs/${theme}/dark/`,
  };
}
