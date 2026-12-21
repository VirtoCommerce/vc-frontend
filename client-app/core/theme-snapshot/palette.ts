import { watch } from "vue";
import { useDarkMode } from "@/core/composables/useDarkMode";
import { useThemeContext } from "@/core/composables/useThemeContext";
import { writeThemeVariables } from "@/core/plugins/config.plugin";
import { useThemeSnapshot } from "./useThemeSnapshot";
import type { IThemePalette } from "./types";
import type { IThemeConfigPreset } from "@/core/types";

export function setupThemePalette(hasWhiteLabelingPreset: () => boolean): void {
  const { theme, shownDesign } = useThemeSnapshot();
  const { themeContext } = useThemeContext();
  const { setActivePreset } = useDarkMode();
  const presetPalette = { light: themeContext.value.preset, dark: themeContext.value.darkPreset };

  function activatePreset(): void {
    setActivePreset(!!themeContext.value.darkPreset);
  }

  function applyPalette(palette: IThemePalette | undefined): void {
    // Nothing checks that a palette has every token, and a storefront release can add one that older snapshots lack.
    const source = palette
      ? {
          light: { ...presetPalette.light, ...palette.light } as IThemeConfigPreset,
          dark: palette.dark ? ({ ...presetPalette.dark, ...palette.dark } as IThemeConfigPreset) : undefined,
        }
      : presetPalette;

    themeContext.value.preset = source.light;
    themeContext.value.darkPreset = source.dark;
  }

  // A theme's design brings its own preset once its CSS is shown; white-labeling still wins over it.
  const getPalette = () => shownDesign.value?.preset ?? theme.value?.palette;

  if (!hasWhiteLabelingPreset()) {
    applyPalette(getPalette());
  }

  activatePreset();

  watch(getPalette, (palette) => {
    if (hasWhiteLabelingPreset()) {
      return;
    }

    applyPalette(palette);

    const { preset, darkPreset } = themeContext.value;

    if (preset) {
      writeThemeVariables(preset, darkPreset);
      activatePreset();
    }
  });
}
