import { toRaw, watch } from "vue";
import { useThemeContext } from "@/core/composables/useThemeContext";
import { IS_DEVELOPMENT } from "@/core/constants/environment";
import { Logger, withTimeout } from "@/core/utilities";
import {
  CLASSIC_DESIGN,
  DESIGN_NAMES,
  loadDesignChunk,
  loadDesignFonts,
  replaceStylesheetLinks,
  setDesignAttribute,
  setPresetAttribute,
} from "@/core/utilities/design";
import { THEME_SNAPSHOT_LOG_SCOPE } from "./query";
import { useThemeSnapshot } from "./useThemeSnapshot";
import type { IThemeBuiltInDesign, IThemeViewDesign } from "./types";

type ThemeDesignType = IThemeViewDesign | IThemeBuiltInDesign;

const THEME_DESIGN_ATTRIBUTE = "data-theme-design";
const CSS_LOAD_WARNING = `${THEME_SNAPSHOT_LOG_SCOPE} Failed to load the theme's design styles.`;
/** As long as the boot waits for a refetched snapshot; a design's CSS that loads later still shows. */
const THEME_CSS_TIMEOUT_MS = 1500;

/** A bundled design picked by name: it has no CSS of its own. */
function isBuiltInDesign(design: ThemeDesignType): design is IThemeBuiltInDesign {
  return design.css === undefined && design.cssUrl === undefined;
}

function isSameDesign(design: ThemeDesignType | undefined, other: ThemeDesignType | undefined): boolean {
  if (design === other) {
    return true;
  }

  if (!design || !other) {
    return false;
  }

  return (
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
 * bundled one. Its preset and styles replace the theme's palette and styles only once its CSS is shown; the shown
 * design's new preset or styles, with the same CSS and fonts, apply at once. A bundled design the theme picks by name
 * shows once its styles are in, with the active preset and the theme's palette and styles; an unknown name, or styles
 * that fail to load, keep `bundledDesign`, and classic shows when its styles fail too. The promise settles once the
 * first design's styles have loaded or failed, or after 1.5 s with the bundled design still shown; never rejects.
 */
export function setupThemeDesign(bundledDesign: string, hasWhiteLabelingPreset: () => boolean): Promise<void> {
  const { theme, shownDesign, setShownDesign, rejectDesign } = useThemeSnapshot();
  const { themeContext } = useThemeContext();
  let wanted: ThemeDesignType | undefined;
  /** The bundled design on `html[data-design]` whenever no own design shows. */
  let bundledShown = bundledDesign;

  function showDesign(design: IThemeViewDesign): void {
    setShownDesign(design);
    setDesignAttribute(design.name);

    if (!hasWhiteLabelingPreset()) {
      setPresetAttribute(design.name);
    }

    loadDesignFonts(design.name, design.fonts);
  }

  function toBundledName(design: IThemeBuiltInDesign | undefined): string {
    const name = design?.name ?? bundledDesign;

    if (name === CLASSIC_DESIGN || DESIGN_NAMES.includes(name)) {
      return name;
    }

    if (IS_DEVELOPMENT) {
      Logger.warn(
        `${THEME_SNAPSHOT_LOG_SCOPE} Unknown design "${name}": no bundled design has this name, so "${bundledDesign}" shows.`,
      );
    }

    return bundledDesign;
  }

  /** The first design whose styles load: the asked one, the storefront's, then classic, which has none to fail. */
  async function loadBundledDesign(name: string): Promise<string> {
    for (const candidate of [name, bundledDesign]) {
      if (await loadDesignChunk(candidate)) {
        return candidate;
      }
    }

    return CLASSIC_DESIGN;
  }

  async function showBundledDesign(design: IThemeBuiltInDesign | undefined): Promise<void> {
    let name = toBundledName(design);

    if (shownDesign.value || name !== bundledShown) {
      // Its rules match nothing until `html[data-design]` names it, so the shown design stays until they are in.
      name = await loadBundledDesign(name);

      if (wanted !== design) {
        return;
      }
    }

    removeDesignLink();
    setDesignStyle(undefined);

    if (!shownDesign.value && name === bundledShown) {
      return;
    }

    bundledShown = name;
    setShownDesign(undefined);
    setDesignAttribute(name);
    setPresetAttribute(themeContext.value.activePresetName ?? "");
    loadDesignFonts(name);
  }

  async function apply(design: ThemeDesignType | undefined): Promise<void> {
    if (isSameDesign(design, wanted)) {
      // Nothing to load: only the preset or the styles changed, and they follow the shown design.
      if (design && !isBuiltInDesign(design) && toRaw(shownDesign.value) === wanted) {
        wanted = design;
        setShownDesign(design);
      }

      return;
    }

    wanted = design;

    if (!design || isBuiltInDesign(design)) {
      await showBundledDesign(design);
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
