import { watch } from "vue";
import { useThemeContext } from "@/core/composables/useThemeContext";
import { isRecord, isStringRecord, Logger, withTimeout } from "@/core/utilities";
import {
  loadDesignFonts,
  replaceStylesheetLinks,
  setDesignAttribute,
  setPresetAttribute,
} from "@/core/utilities/design";
import { isThemeFontUrl, isThemeName } from "@/core/utilities/design/theme-folder";
import { THEME_SNAPSHOT_LOG_SCOPE } from "./query";
import { useThemeSnapshot } from "./useThemeSnapshot";
import type { IThemeDesign, IThemePalette, IThemeViewDesign } from "./types";

const THEME_DESIGN_ATTRIBUTE = "data-theme-design";
const CSS_LOAD_WARNING = `${THEME_SNAPSHOT_LOG_SCOPE} Failed to load the theme's design styles.`;
/** Site Builder's endpoint for a published design's CSS, on the storefront's own origin. */
const THEME_CSS_PATH = "/api/site-builder/theme/css/";
/** A `\` the URL parser reads as `/`, or an encoded dot or slash it keeps and a proxy may decode into a path step. */
const PATH_ESCAPE_REGEX = /\\|%(?:2e|2f|5c)/i;
/** As long as the boot waits for a refetched snapshot; a design's CSS that loads later still shows. */
const THEME_CSS_TIMEOUT_MS = 1500;

/** A path that starts with one `/` and, resolved against this origin, still names Site Builder's endpoint. */
function toCssUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || PATH_ESCAPE_REGEX.test(value)) {
    return undefined;
  }

  try {
    const url = new URL(value, window.location.origin);

    return url.origin === window.location.origin && url.pathname.startsWith(THEME_CSS_PATH) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function readPreset(value: unknown): IThemePalette | undefined {
  const light = isRecord(value) ? value.light : undefined;
  const dark = isRecord(value) ? value.dark : undefined;

  if (!isStringRecord(light) || (dark !== undefined && !isStringRecord(dark))) {
    return undefined;
  }

  return isStringRecord(dark) ? { light, dark } : { light };
}

function toThemeDesign(value: unknown): IThemeDesign | undefined {
  if (!isRecord(value) || !isThemeName(value.name)) {
    return undefined;
  }

  const cssUrl = toCssUrl(value.cssUrl);
  const preset = readPreset(value.preset);

  if (!cssUrl || !preset) {
    return undefined;
  }

  return {
    name: value.name,
    cssUrl,
    fonts: Array.isArray(value.fonts) ? value.fonts.filter(isThemeFontUrl) : [],
    preset,
  };
}

/** A snapshot's design, or `undefined` when it has none or one the storefront must not load. */
export function readThemeDesign(value: unknown): IThemeDesign | undefined {
  if (value === undefined) {
    return undefined;
  }

  const design = toThemeDesign(value);

  if (!design) {
    Logger.warn(`${THEME_SNAPSHOT_LOG_SCOPE} Ignored the snapshot's design: the bundled design shows`, value);
  }

  return design;
}

function isSameDesign(design: IThemeViewDesign | undefined, other: IThemeViewDesign | undefined): boolean {
  if (design === other) {
    return true;
  }

  return (
    !!design &&
    !!other &&
    design.name === other.name &&
    design.cssUrl === other.cssUrl &&
    design.css === other.css &&
    design.fonts.join("\n") === other.fonts.join("\n")
  );
}

function setDesignStyle(css: string | undefined): void {
  let style = document.head.querySelector(`style[${THEME_DESIGN_ATTRIBUTE}]`);

  if (css === undefined) {
    style?.remove();
    return;
  }

  if (!style) {
    style = document.createElement("style");
    style.setAttribute(THEME_DESIGN_ATTRIBUTE, "");
    document.head.append(style);
  }

  style.textContent = css;
}

function removeDesignLink(): void {
  replaceStylesheetLinks(THEME_DESIGN_ATTRIBUTE, [], CSS_LOAD_WARNING);
}

function loadDesignLink(cssUrl: string): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    replaceStylesheetLinks(THEME_DESIGN_ATTRIBUTE, [cssUrl], CSS_LOAD_WARNING, resolve);
  });
}

/**
 * Shows the theme's design in place of `bundledDesign`: its name on `html[data-design]`, and on `html[data-preset]`
 * unless white-labeling sets the preset; its fonts; its CSS. A design whose CSS fails to load gives way to the
 * bundled one. Its preset replaces the theme's palette and styles only once its CSS is shown. The promise settles
 * once the first design's CSS has loaded or failed, or after 1.5 s with the bundled design still shown; never rejects.
 */
export function setupThemeDesign(bundledDesign: string, hasWhiteLabelingPreset: () => boolean): Promise<void> {
  const { theme, shownDesign, setShownDesign, rejectDesign } = useThemeSnapshot();
  const { themeContext } = useThemeContext();
  let wanted: IThemeViewDesign | undefined;

  function showDesign(design: IThemeViewDesign): void {
    setShownDesign(design);
    setDesignAttribute(design.name);

    if (!hasWhiteLabelingPreset()) {
      setPresetAttribute(design.name);
    }

    loadDesignFonts(design.name, design.fonts);
  }

  function showBundledDesign(): void {
    if (!shownDesign.value) {
      return;
    }

    setShownDesign(undefined);
    setDesignAttribute(bundledDesign);
    setPresetAttribute(themeContext.value.activePresetName ?? "");
    loadDesignFonts(bundledDesign);
  }

  async function apply(design: IThemeViewDesign | undefined): Promise<void> {
    if (isSameDesign(design, wanted)) {
      return;
    }

    wanted = design;

    if (!design) {
      removeDesignLink();
      setDesignStyle(undefined);
      showBundledDesign();
      return;
    }

    if (design.css !== undefined) {
      removeDesignLink();
      setDesignStyle(design.css);
      showDesign(design);
      return;
    }

    const { cssUrl } = design;

    if (cssUrl === undefined) {
      return;
    }

    // Loaded before the attributes switch, so its rules match nothing until then: the first design keeps the bundled
    // one meanwhile, but a design replacing a shown one leaves the page without either until it loads.
    const isLoaded = await loadDesignLink(cssUrl);

    if (wanted !== design) {
      return;
    }

    if (!isLoaded) {
      rejectDesign(cssUrl);
      return;
    }

    setDesignStyle(undefined);
    showDesign(design);
  }

  watch(
    () => theme.value?.design,
    (design) => void apply(design),
  );

  return withTimeout(apply(theme.value?.design), THEME_CSS_TIMEOUT_MS).then(() => undefined);
}
