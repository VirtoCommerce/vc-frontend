import { getDesignFonts } from "@/core/utilities/design";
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
  /** Soft as a theme folder named `sb-example`, by path. */
  example: Record<string, string>;
}

const SOFT = "soft";
const SOFT_FOLDER = `designs/${SOFT}/`;
const EXAMPLE = "sb-example";
const LOAD = /meta\.load-css\("(blocks|dark)\/([\w-]+)"\)/g;

type FolderType = "blocks" | "dark";

const appSources = import.meta.glob<string>("@/designs/soft/**/*.scss", {
  query: "?raw",
  import: "default",
  eager: true,
});
const kitSources = import.meta.glob<string>("@/ui-kit/styles/designs/soft/**/*.scss", {
  query: "?raw",
  import: "default",
  eager: true,
});

function softPath(file: string): string {
  return file.slice(file.lastIndexOf(SOFT_FOLDER) + SOFT_FOLDER.length);
}

/** Soft's sources by their path in its folder: `index.scss`, `blocks/app-header.scss`. */
function bySoftPath(sources: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(sources).map(([file, text]) => [softPath(file), text]));
}

function toExample(text: string): string {
  return text.replaceAll(`data-design="${SOFT}"`, `data-design="${EXAMPLE}"`);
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

/** Soft's two folders, ui-kit's and the app's, as one theme folder: one index, one `_tokens.scss`, one `blocks/`. */
function getThemeExample(): Record<string, string> {
  const app = bySoftPath(appSources);
  const kit = bySoftPath(kitSources);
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

    return folder ? [[`${files[folder]}${path.slice(folder.length + 1)}`, toExample(text)]] : [];
  });
  const example: Record<string, string> = {
    ...Object.fromEntries(blocks),
    [files.preset]: toJsonFile(presets.default),
    [files.darkPreset]: toJsonFile(darkPresets.default),
    [files.config]: toJsonFile({ fonts: getDesignFonts(SOFT) }),
    [files.index]: `${index}\n`,
    [files.tokens]: toExample([kit["_tokens.scss"], app["_tokens.scss"]].filter(Boolean).join("\n")),
  };

  return Object.fromEntries(Object.entries(example).sort(([a], [b]) => (a < b ? -1 : 1)));
}

export function getThemeCatalog(): IThemeCatalog {
  return {
    frontendVersion: import.meta.env.APP_VERSION,
    layers: [...THEME_LAYERS],
    blocks: __SB_THEME_FACTS__.blocks,
    tokens: Object.keys(__SB_DESIGN_FACTS__.tokens).sort((a, b) => (a < b ? -1 : 1)),
    example: getThemeExample(),
  };
}
