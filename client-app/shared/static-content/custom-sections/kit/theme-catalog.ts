import { CLASSIC_DESIGN, DESIGN_NAMES, getDesignFonts } from "@/core/utilities/design";
import { getThemeFiles, THEME_LAYERS } from "@/core/utilities/design/theme-folder";
import { darkPresets, presets } from "@/ui-kit/presets";

/** What a Site Builder theme is built against: the designer sends its sources only to a storefront that has this. */
export interface IThemeCatalog {
  /** A theme built by another version is rebuilt before it is published. */
  frontendVersion: string;
  /** The cascade layers a theme writes in. */
  layers: string[];
  /** The blocks a theme's `blocks/` and `dark/` files may be named after, sorted. */
  blocks: string[];
  /** The design tokens, sorted. */
  tokens: string[];
  /** Soft as a theme folder named `sb-example`, by path. Kept for designers that do not read `examples`. */
  example: Record<string, string>;
  /** The bundled designs a theme may pick by name, in the order a designer lists them: classic first. */
  designs: string[];
  /** Per bundled design, the theme folder `sb-example` an own design based on it starts from, by path. */
  examples: Record<string, Record<string, string>>;
}

const SOFT = "soft";
const EXAMPLE = "sb-example";
const LOAD = /meta\.load-css\("(blocks|dark)\/([\w-]+)"\)/g;
/** Classic's own values of the tokens its example sets, as the storefront falls back to them. */
const CLASSIC_EXAMPLE_TOKENS = ["--vc-base-font-family", "--vc-radius"];

type FolderType = "blocks" | "dark";

const appSources = import.meta.glob<string>("@/designs/*/**/*.scss", {
  query: "?raw",
  import: "default",
  eager: true,
});
const kitSources = import.meta.glob<string>("@/ui-kit/styles/designs/*/**/*.scss", {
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

function loadsOf(index: string | undefined, folder: FolderType): string[] {
  return [...(index ?? "").matchAll(LOAD)].filter(([, kind]) => kind === folder).map(([, , name]) => name);
}

/** One `@layer` of the example's index: its blocks under `html`, their dark values under `html.dark`. */
function layerSource(layer: string, index: string | undefined): string {
  const rule = (html: string, folder: FolderType) => [
    `  ${html}[data-design="${EXAMPLE}"] {`,
    ...loadsOf(index, folder).map((name) => `    @include meta.load-css("${folder}/${name}");`),
    "  }",
  ];

  return [`@layer ${layer} {`, ...rule("html", "blocks"), "", ...rule("html.dark", "dark"), "}"].join("\n");
}

function sortByPath(files: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** The classic default preset, light and dark, as the example's own preset. */
function presetFiles(): Record<string, string> {
  const files = getThemeFiles(EXAMPLE);

  return { [files.preset]: toJsonFile(presets.default), [files.darkPreset]: toJsonFile(darkPresets.default) };
}

/** A bundled design's two folders, ui-kit's and the app's, as one theme folder: one index, one `_tokens.scss`, one `blocks/`. */
function getDesignExample(design: string): Record<string, string> {
  const app = byDesignPath(appSources, design);
  const kit = byDesignPath(kitSources, design);
  const files = getThemeFiles(EXAMPLE);

  if (app["index.scss"] === undefined) {
    return {};
  }

  const index = [
    '@use "sass:meta";',
    '@layer theme {\n  @include meta.load-css("tokens");\n}',
    layerSource("vc.design.kit", kit["index.scss"]),
    layerSource("vc.design.app", app["index.scss"]),
  ].join("\n\n");
  const blocks = [...Object.entries(kit), ...Object.entries(app)].flatMap(([path, text]): [string, string][] => {
    const folder = (["blocks", "dark"] as const).find((name) => path.startsWith(`${name}/`));

    return folder ? [[`${files[folder]}${path.slice(folder.length + 1)}`, toExample(text, design)]] : [];
  });

  return sortByPath({
    ...Object.fromEntries(blocks),
    ...presetFiles(),
    [files.config]: toJsonFile({ fonts: getDesignFonts(design) }),
    [files.index]: `${index}\n`,
    [files.tokens]: toExample([kit["_tokens.scss"], app["_tokens.scss"]].filter(Boolean).join("\n"), design),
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
    [files.config]: toJsonFile({ fonts: getDesignFonts(CLASSIC_DESIGN) }),
    [files.index]: '@use "sass:meta";\n\n@layer theme {\n  @include meta.load-css("tokens");\n}\n',
    [files.tokens]: [`html[data-design="${EXAMPLE}"] {`, ...tokens, "}", ""].join("\n"),
  });
}

/** The bundled designs a theme may pick: classic, then every design folder. */
function getBuiltInDesigns(): string[] {
  return [CLASSIC_DESIGN, ...DESIGN_NAMES];
}

function getThemeExamples(): Record<string, Record<string, string>> {
  return Object.fromEntries(
    getBuiltInDesigns().map((design) => [
      design,
      design === CLASSIC_DESIGN ? getClassicExample() : getDesignExample(design),
    ]),
  );
}

export function getThemeCatalog(): IThemeCatalog {
  const examples = getThemeExamples();

  return {
    frontendVersion: import.meta.env.APP_VERSION,
    layers: [...THEME_LAYERS],
    blocks: __SB_THEME_FACTS__.blocks,
    tokens: Object.keys(__SB_DESIGN_FACTS__.tokens).sort((a, b) => (a < b ? -1 : 1)),
    example: examples[SOFT] ?? {},
    designs: getBuiltInDesigns(),
    examples,
  };
}
