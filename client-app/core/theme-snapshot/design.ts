import { watch } from "vue";
import { useThemeContext } from "@/core/composables/useThemeContext";
import { isRecord, Logger } from "@/core/utilities";
import { loadDesignFonts, replaceStylesheetLinks, setDesignAttribute, setPresetAttribute } from "@/core/utilities/design";
import { isThemeName } from "@/core/utilities/design/theme-folder";
import { THEME_SNAPSHOT_LOG_SCOPE } from "./query";
import { useThemeSnapshot } from "./useThemeSnapshot";
import type { IThemeDesign, IThemePalette, IThemeViewDesign } from "./types";

const GOOGLE_FONTS_ORIGIN = "https://fonts.googleapis.com";
const THEME_DESIGN_ATTRIBUTE = "data-theme-design";
const CSS_LOAD_WARNING = "Failed to load the theme's design styles.";

type AssetUrlResolverType = (url: string, assetsBaseUrl: string | undefined) => string | undefined;

function toUrl(value: unknown): URL | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  try {
    return new URL(value, document.baseURI);
  } catch {
    return undefined;
  }
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every((item) => typeof item === "string");
}

function readPreset(value: unknown): IThemePalette | undefined {
  const light = isRecord(value) ? value.light : undefined;
  const dark = isRecord(value) ? value.dark : undefined;

  if (!isStringRecord(light) || (dark !== undefined && !isStringRecord(dark))) {
    return undefined;
  }

  return isStringRecord(dark) ? { light, dark } : { light };
}

function toThemeDesign(value: unknown, assetsBaseUrl: unknown): IThemeDesign | undefined {
  if (
    !isRecord(value) ||
    !isThemeName(value.name) ||
    typeof value.sourcesHash !== "string" ||
    typeof value.builtWith !== "string"
  ) {
    return undefined;
  }

  const cssUrl = toUrl(value.cssUrl);
  const base = toUrl(assetsBaseUrl);
  const preset = readPreset(value.preset);

  // Only the asset library's origin serves a theme's CSS: the server checked it, no other host did.
  if (!cssUrl || !base || cssUrl.origin === "null" || cssUrl.origin !== base.origin || !preset) {
    return undefined;
  }

  return {
    name: value.name,
    cssUrl: cssUrl.href,
    sourcesHash: value.sourcesHash,
    builtWith: value.builtWith,
    fonts: Array.isArray(value.fonts) ? value.fonts.filter((font): font is string => typeof font === "string") : [],
    preset,
  };
}

/** A snapshot's design, or `undefined` when it has none or one the storefront must not load. */
export function readThemeDesign(value: unknown, assetsBaseUrl: unknown): IThemeDesign | undefined {
  if (value === undefined) {
    return undefined;
  }

  const design = toThemeDesign(value, assetsBaseUrl);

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
 * bundled one. The promise settles once the first design's CSS has loaded or failed, and never rejects.
 * `toAssetUrl` admits a font from the asset library; a Google Fonts stylesheet needs no check.
 */
export function setupThemeDesign(
  bundledDesign: string,
  hasWhiteLabelingPreset: () => boolean,
  toAssetUrl: AssetUrlResolverType,
): Promise<void> {
  const { theme, rejectDesign } = useThemeSnapshot();
  const { themeContext } = useThemeContext();
  let wanted: IThemeViewDesign | undefined;
  let isShown = false;

  function toFontUrl(font: string): string | undefined {
    const url = toUrl(font);

    return url?.origin === GOOGLE_FONTS_ORIGIN ? url.href : toAssetUrl(font, theme.value?.assetsBaseUrl);
  }

  function showDesign(design: IThemeViewDesign): void {
    isShown = true;
    setDesignAttribute(design.name);

    if (!hasWhiteLabelingPreset()) {
      setPresetAttribute(design.name);
    }

    loadDesignFonts(design.name, design.fonts.flatMap((font) => toFontUrl(font) ?? []));
  }

  function showBundledDesign(): void {
    if (!isShown) {
      return;
    }

    isShown = false;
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

    // Loaded before the attributes switch: until then the CSS matches nothing, and the bundled design stays.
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

  return apply(theme.value?.design);
}
