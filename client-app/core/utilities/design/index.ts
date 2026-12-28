import settingsData from "@/config/settings_data.json";
import { IS_DEVELOPMENT } from "@/core/constants/environment";
import { Logger } from "@/core/utilities/logger";
import { ignoreChunkLoadFailure } from "@/core/utilities/optional-chunk";
import { customFonts } from "@/designs/custom-fonts";
import { presetStyles as kitPresetStyles } from "@/ui-kit/presets";
import type { IDesignConfig, IThemeConfig } from "@/core/types";

export const CLASSIC_DESIGN = "classic";

export type DesignStylesType = Record<string, () => Promise<unknown>>;

/** Keys modules by the design folder they sit in: `/client-app/designs/soft/index.scss` gives `soft`. */
export function byDesignName<T>(modules: Record<string, T>): Record<string, T> {
  const named: Record<string, T> = {};

  for (const [file, module] of Object.entries(modules)) {
    const name = file.split("/").at(-2);

    if (name) {
      named[name] = module;
    }
  }

  return named;
}

/** Keys modules by file name: `/client-app/assets/presets/mercury.scss` gives `mercury`. */
export function byFileName<T>(modules: Record<string, T>): Record<string, T> {
  const named: Record<string, T> = {};

  for (const [file, module] of Object.entries(modules)) {
    named[file.slice(file.lastIndexOf("/") + 1, file.lastIndexOf("."))] = module;
  }

  return named;
}

const DESIGN_STYLES: DesignStylesType = byDesignName(import.meta.glob("@/designs/*/index.scss"));

/** Joins stylesheet sets by name: a name in several sets loads each, in the order given, so a later one wins. */
export function mergeStyles(...sets: DesignStylesType[]): DesignStylesType {
  const merged: DesignStylesType = {};

  for (const set of sets) {
    for (const [name, load] of Object.entries(set)) {
      const previous = ownValue(merged, name);

      merged[name] = previous
        ? async () => {
            // A failed earlier stylesheet still lets the later one load, and its error is rethrown after.
            // It is claimed at once: chunk-load recovery looks for the claim on a zero-delay timer.
            let earlier: { error: unknown } | undefined;

            try {
              await previous();
            } catch (error) {
              ignoreChunkLoadFailure(error);
              earlier = { error };
            }

            try {
              await load();
            } catch (error) {
              // Only the later error reaches the caller's report, so the claimed earlier one is logged here.
              if (earlier) {
                Logger.error("Failed to load a stylesheet.", earlier.error);
              }

              throw error;
            }

            if (earlier) {
              throw earlier.error;
            }
          }
        : load;
    }
  }

  return merged;
}

/**
 * A preset's optional stylesheet, `<name>.scss` next to its JSON: ui-kit's for a stock preset, the theme's
 * (`client-app/assets/presets/`) for its own preset or for its app blocks in a stock one, loaded after ui-kit's.
 */
const PRESET_STYLES: DesignStylesType = mergeStyles(
  kitPresetStyles,
  byFileName(import.meta.glob("@/assets/presets/*.scss")),
);

const DESIGN_CONFIGS: Record<string, IDesignConfig> = byDesignName(
  import.meta.glob<IDesignConfig>("@/designs/*/design.ts", { eager: true, import: "design" }),
);

/** Every folder in `client-app/designs/` with an `index.scss`. Classic has none. */
export const DESIGN_NAMES: readonly string[] = Object.keys(DESIGN_STYLES);

/** Every design the storefront ships, classic first. */
export const BUILT_IN_DESIGNS: readonly string[] = [CLASSIC_DESIGN, ...DESIGN_NAMES];

export function resolveDesign(value: unknown, known: readonly string[] = DESIGN_NAMES): string {
  return typeof value === "string" && known.includes(value) ? value : CLASSIC_DESIGN;
}

/** Read from the bundled settings, so the design is known before any request. */
export function getDesign(): string {
  const value = (settingsData as IThemeConfig).settings.design;
  const design = resolveDesign(value);

  if (IS_DEVELOPMENT && typeof value === "string" && value !== "" && value !== design) {
    Logger.warn(
      `Unknown design "${value}": no folder in client-app/designs/ with an index.scss has exactly this name, so the storefront uses classic.`,
    );
  }

  return design;
}

export function setDesignAttribute(design: string): void {
  document.documentElement.dataset.design = design;
}

/** The active preset's file name; a preset stylesheet applies only under `html[data-preset="<name>"]`. */
export function setPresetAttribute(preset: string): void {
  document.documentElement.dataset.preset = preset;
}

function ownValue<T>(record: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

/** A fork's list in `client-app/designs/custom-fonts.ts` replaces the design's own `design.ts` list. */
export function getDesignFonts(
  design: string,
  configs: Record<string, IDesignConfig> = DESIGN_CONFIGS,
  custom: Record<string, string[]> = customFonts,
): string[] {
  return ownValue(custom, design) ?? ownValue(configs, design)?.fonts ?? [];
}

/** A link removed before it loads fires no event, so it settles on removal. */
const pendingLinks = new WeakMap<Element, () => void>();

/**
 * Replaces the stylesheet links tagged with `attribute` and logs a link that fails to load. `onSettled` runs once
 * per link: when it loads, fails or is replaced before either.
 */
export function replaceStylesheetLinks(
  attribute: string,
  hrefs: string[],
  warning: string,
  onSettled?: (isLoaded: boolean) => void,
): void {
  document.head.querySelectorAll(`link[${attribute}]`).forEach((link) => {
    pendingLinks.get(link)?.();
    link.remove();
  });

  for (const href of hrefs) {
    const link = document.createElement("link");
    let isSettled = false;
    const settle = (isLoaded: boolean) => {
      if (!isSettled) {
        isSettled = true;
        pendingLinks.delete(link);
        onSettled?.(isLoaded);
      }
    };

    link.rel = "stylesheet";
    link.href = href;
    link.setAttribute(attribute, "");
    link.addEventListener("load", () => settle(true), { once: true });
    link.addEventListener(
      "error",
      () => {
        Logger.warn(warning, link.href);
        settle(false);
      },
      { once: true },
    );
    pendingLinks.set(link, () => settle(false));
    document.head.append(link);
  }
}

export const DESIGN_FONTS_ATTRIBUTE = "data-design-fonts";

/** Fire and forget: the mount never waits for a design's fonts. Replaces the previous design's links. */
export function loadDesignFonts(design: string, fonts: string[] = getDesignFonts(design)): void {
  replaceStylesheetLinks(DESIGN_FONTS_ATTRIBUTE, fonts, "Failed to load the design fonts.");
}

function reportStylesFailure(error: unknown, owner: "design" | "preset"): void {
  ignoreChunkLoadFailure(error);
  Logger.error(`Failed to load the ${owner} styles.`, error);
}

/** `false` when the styles failed to load; a name without styles has nothing to fail. */
async function loadStyles(styles: DesignStylesType, name: string, owner: "design" | "preset"): Promise<boolean> {
  const load = ownValue(styles, name);

  if (!load) {
    return true;
  }

  try {
    await load();
    return true;
  } catch (error) {
    reportStylesFailure(error, owner);
    return false;
  }
}

/**
 * Classic ships with the app; any other design's styles are a lazy chunk it alone downloads.
 * Never rejects: if the chunk fails to load, the app boots without the design's styles.
 */
export async function loadDesignStyles(design: string, styles: DesignStylesType = DESIGN_STYLES): Promise<void> {
  loadDesignFonts(design);
  await loadDesignChunk(design, styles);
}

/**
 * A design's styles without its fonts, for a switch that changes the fonts only once the styles are in. Resolves to
 * `false` when they fail to load; never rejects.
 */
export async function loadDesignChunk(design: string, styles: DesignStylesType = DESIGN_STYLES): Promise<boolean> {
  return design === CLASSIC_DESIGN || loadStyles(styles, design, "design");
}

/**
 * A preset with a stylesheet downloads it as a lazy chunk; a preset without one loads nothing.
 * Never rejects: if the chunk fails to load, the app boots with the preset's colours only.
 */
export async function loadPresetStyles(preset: string, styles: DesignStylesType = PRESET_STYLES): Promise<void> {
  await loadStyles(styles, preset, "preset");
}
