import { useDarkMode } from "@/core/composables/useDarkMode";
import { isRecord, Logger, toNonEmptyString, withTimeout } from "@/core/utilities";
import { isThemeFontUrl, isThemeName } from "@/core/utilities/design/theme-folder";
import { toBuiltInDesign } from "./built-in-design";
import { HTTP_ERROR_MESSAGE_PREFIX, THEME_PREVIEW_PARAMS, THEME_SNAPSHOT_LOG_SCOPE } from "./query";
import { readPreset } from "./request";
import { useThemeSnapshot } from "./useThemeSnapshot";
import type { IThemePalette, IThemeViewDesign } from "./types";

const THEME_PREVIEW_TIMEOUT_MS = 1500;

/**
 * Shows the look the designer signed a link to, drafts included. Never throws: without a valid link the published look
 * stays. The returned wait is limited; a later answer still applies.
 */
export async function setupThemePreview(storeId: string): Promise<void> {
  const params = new URLSearchParams(globalThis.location.search);
  const link = params.get(THEME_PREVIEW_PARAMS.link);

  if (!link) {
    return;
  }

  await withTimeout(
    applyThemePreview(storeId, link, params.get(THEME_PREVIEW_PARAMS.colorScheme)),
    THEME_PREVIEW_TIMEOUT_MS,
  );
}

async function applyThemePreview(storeId: string, link: string, colorScheme: string | null): Promise<void> {
  try {
    const query = new URLSearchParams({ storeId, link });
    const response = await fetch(`/api/site-builder/theme/preview?${query.toString()}`);

    if (!response.ok) {
      throw new Error(`${HTTP_ERROR_MESSAGE_PREFIX}${response.status}`);
    }

    showThemePreview(await response.json());
  } catch (error) {
    Logger.warn(`${THEME_SNAPSHOT_LOG_SCOPE} The previewed design did not load: the published one shows`, error);
    return;
  }

  if (colorScheme === "light" || colorScheme === "dark") {
    useDarkMode().setColorModeOverride(colorScheme);
  }
}

function showThemePreview(value: unknown): void {
  if (!isRecord(value)) {
    throw new Error("The theme preview response is not an object");
  }

  const { setBuiltDesign, setDraft } = useThemeSnapshot();
  // The platform may leave a `null` part out of its answer.
  const draft = {
    isLookOnly: true,
    palette: readPalette(value.palette),
    styles: isRecord(value.styles) ? value.styles : null,
    assetsBaseUrl: toNonEmptyString(value.assetsBaseUrl),
  };
  const bundledDesign = (value.design ?? null) === null ? null : toBuiltInDesign(value.design);

  if (bundledDesign === undefined) {
    setBuiltDesign(readOwnDesign(value.design));
    setDraft(draft);
  } else {
    setDraft({ ...draft, design: bundledDesign });
  }
}

/** Unlike a design's preset, a theme's palette without a dark part means no dark theme. */
function readPalette(value: unknown): IThemePalette | null {
  const palette = readPreset(value);

  if (!palette) {
    return null;
  }

  return isRecord(value) && isRecord(value.dark) ? palette : { light: palette.light };
}

function readOwnDesign(value: unknown): IThemeViewDesign {
  const preset = isRecord(value) ? readPreset(value.preset) : undefined;

  if (!isRecord(value) || !isThemeName(value.name) || typeof value.css !== "string" || !preset) {
    throw new Error("The theme preview's design is not one this storefront reads");
  }

  return {
    name: value.name,
    css: value.css,
    fonts: Array.isArray(value.fonts) ? value.fonts.filter(isThemeFontUrl) : [],
    preset,
    ...(isRecord(value.styles) ? { styles: value.styles } : {}),
  };
}
