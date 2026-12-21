// A theme Site Builder stores as sources and the preview builds: its name, its files and where its CSS may go.

const THEME_NAME = /^sb-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const THEME_NAME_MAX_LENGTH = 40;

/** The layers a theme's rules may sit in; the storefront's own stylesheet declares their order. */
export const THEME_LAYERS: readonly string[] = ["theme", "vc.design.kit", "vc.design.app", "vc.preset"];

export interface IThemeFiles {
  preset: string;
  darkPreset: string;
  /** Optional: the preset's own rules, in `vc.preset`. */
  presetStyles: string;
  index: string;
  /** `{ "fonts": [...] }` */
  config: string;
  tokens: string;
  /** The folder of the block files, `*.scss` only. */
  blocks: string;
  /** The folder of the blocks' dark files, `*.scss` only. */
  dark: string;
}

/** `sb-` and lowercase words joined by `-`: a theme never takes a bundled design's name. */
export function isThemeName(value: unknown): value is string {
  return typeof value === "string" && value.length <= THEME_NAME_MAX_LENGTH && THEME_NAME.test(value);
}

/** The paths of a theme's files in its folder, which mirrors `client-app/`. */
export function getThemeFiles(theme: string): IThemeFiles {
  return {
    preset: `assets/presets/${theme}.json`,
    darkPreset: `assets/presets/${theme}.dark.json`,
    presetStyles: `assets/presets/${theme}.scss`,
    index: `designs/${theme}/index.scss`,
    config: `designs/${theme}/design.json`,
    tokens: `designs/${theme}/_tokens.scss`,
    blocks: `designs/${theme}/blocks/`,
    dark: `designs/${theme}/dark/`,
  };
}
