import { darkPresets, presets } from "@/assets/presets";
import { BUNDLED_DESIGNS, CLASSIC_DESIGN, getDesignFonts } from "@/core/utilities/design";
import {
  DESIGN_NAME_MAX_LENGTH,
  getThemeFiles,
  isBundledDesignName,
  isThemeFontUrl,
  THEME_LAYERS,
} from "@/core/utilities/design/theme-folder";
import { Logger } from "@/core/utilities/logger";

/** What a Site Builder theme is built against: the designer sends its sources only to a storefront that has this. */
export interface IThemeCatalog {
  /** A theme built by another version is rebuilt before it is published. */
  frontendVersion: string;
  /** The cascade layers a theme writes in. */
  layers: string[];
  /** The blocks a theme's `blocks/` and `dark/` files may be named after, sorted. */
  blocks: string[];
  /**
   * The base design tokens, sorted: fonts, headings, text sizes, line heights, weights, letter spacing, radii and
   * shadows. A theme may set any other `--vc-*` token too: the component tokens are in the token table of
   * `client-app/assets/styles/README.md`, and `examples.soft` sets many of them.
   */
  tokens: string[];
  /** The bundled designs a theme may pick by name, in the order a designer lists them: classic first. */
  designs: string[];
  /** Per bundled design, the theme folder `sb-example` an own design based on it starts from, by path. */
  examples: Record<string, Record<string, string>>;
}

const EXAMPLE = "sb-example";
/** Classic's own values of the tokens its example sets, as the storefront falls back to them. */
const CLASSIC_EXAMPLE_TOKENS = ["--vc-base-font-family", "--vc-radius"];

/** Site Builder refuses the whole catalog, its sections too, for one name that breaks its rule. */
const catalogDesigns = BUNDLED_DESIGNS.filter(isBundledDesignName);
const skippedDesigns = BUNDLED_DESIGNS.filter((design) => !isBundledDesignName(design));

if (skippedDesigns.length) {
  Logger.warn(
    `Site Builder does not list these folders of client-app/designs/: ${skippedDesigns.join(", ")}. A name is lowercase words (a-z, 0-9) joined by single hyphens, at most ${DESIGN_NAME_MAX_LENGTH} characters, and does not start with "sb-".`,
  );
}

const designSources = import.meta.glob<string>("@/designs/*/**/*.scss", {
  query: "?raw",
  import: "default",
  eager: true,
});
/** A design's sources by their path in its folder: `index.scss`, `blocks/app-header.scss`. */
function byDesignPath(sources: Record<string, string>, design: string): Record<string, string> {
  const folder = `/designs/${design}/`;

  return Object.fromEntries(
    Object.entries(sources).flatMap(([file, text]): [string, string][] => {
      const start = file.indexOf(folder);

      return start === -1 ? [] : [[file.slice(start + folder.length), text]];
    }),
  );
}

function toExample(text: string, design: string): string {
  return text.replaceAll(`data-design="${design}"`, `data-design="${EXAMPLE}"`);
}

function toJsonFile(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function sortByPath(files: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** The storefront's default preset, light and dark, as the example's own preset. */
function presetFiles(): Record<string, string> {
  const files = getThemeFiles(EXAMPLE);

  return { [files.preset]: toJsonFile(presets.default), [files.darkPreset]: toJsonFile(darkPresets.default) };
}

/** Only the fonts a theme may list: a fork's design may load others. */
function configFile(design: string): string {
  return toJsonFile({ fonts: getDesignFonts(design).filter(isThemeFontUrl) });
}

/** A bundled design's folder as a theme folder. */
function getDesignExample(design: string): Record<string, string> {
  const sources = byDesignPath(designSources, design);
  const files = getThemeFiles(EXAMPLE);

  if (sources["index.scss"] === undefined) {
    return {};
  }

  const blocks = Object.entries(sources).flatMap(([path, text]): [string, string][] => {
    const folder = (["blocks", "dark"] as const).find((name) => path.startsWith(`${name}/`));

    return folder ? [[`${files[folder]}${path.slice(folder.length + 1)}`, toExample(text, design)]] : [];
  });

  return sortByPath({
    ...Object.fromEntries(blocks),
    ...presetFiles(),
    [files.config]: configFile(design),
    [files.index]: toExample(sources["index.scss"], design),
    [files.tokens]: toExample(sources["_tokens.scss"] ?? "", design),
  });
}

/** Classic has no folder: its example sets only the base font and radius, at classic's values, under its own name. */
function getClassicExample(): Record<string, string> {
  const files = getThemeFiles(EXAMPLE);
  const facts = __SB_DESIGN_FACTS__.tokens;
  const tokens = CLASSIC_EXAMPLE_TOKENS.filter((token) => Object.hasOwn(facts, token)).map(
    (token) => `  ${token}: ${facts[token].fallback};`,
  );

  return sortByPath({
    ...presetFiles(),
    [files.config]: configFile(CLASSIC_DESIGN),
    [files.index]: '@use "sass:meta";\n\n@layer theme {\n  @include meta.load-css("tokens");\n}\n',
    [files.tokens]: [`html[data-design="${EXAMPLE}"] {`, ...tokens, "}", ""].join("\n"),
  });
}

function getThemeExamples(): Record<string, Record<string, string>> {
  return Object.fromEntries(
    catalogDesigns.map((design) => [
      design,
      design === CLASSIC_DESIGN ? getClassicExample() : getDesignExample(design),
    ]),
  );
}

export function getThemeCatalog(): IThemeCatalog {
  return {
    frontendVersion: import.meta.env.APP_VERSION,
    layers: [...THEME_LAYERS],
    blocks: __SB_THEME_FACTS__.blocks,
    tokens: Object.keys(__SB_DESIGN_FACTS__.tokens).sort((a, b) => (a < b ? -1 : 1)),
    designs: [...catalogDesigns],
    examples: getThemeExamples(),
  };
}
