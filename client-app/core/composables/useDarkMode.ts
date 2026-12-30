import { createGlobalState, useLocalStorage, useMediaQuery } from "@vueuse/core";
import { computed, ref, watch } from "vue";
import { darkPresets } from "@/assets/presets";

type ColorModeType = "light" | "dark" | "system";

const VALID_MODES = new Set<ColorModeType>(["light", "dark", "system"]);

const DARK_AVAILABLE_KEY = "vc-dark-available";

function _useDarkMode() {
  // IMPORTANT: The serialized format of this value is read by the inline FOUC
  // script in index.html. If you change the serializer, update that script too.
  const storedMode = useLocalStorage<ColorModeType>("vc-color-mode", "system");

  // Sanitise value coming from localStorage – if the stored string is not
  // one of the valid modes (e.g. manually corrupted), fall back to "system".
  if (!VALID_MODES.has(storedMode.value)) {
    storedMode.value = "system";
  }

  const systemPrefersDark = useMediaQuery("(prefers-color-scheme: dark)");
  const colorModeOverride = ref<"light" | "dark">();
  /** The mode in effect. A visitor's choice replaces the override. */
  const colorMode = computed<ColorModeType>({
    get: () => colorModeOverride.value ?? storedMode.value,
    set: (mode) => {
      colorModeOverride.value = undefined;
      storedMode.value = mode;
    },
  });
  const isPresetKnown = ref(false);
  const hasDarkPreset = ref(false);

  const isDarkModeAvailable = computed(() => hasDarkPreset.value);

  const isDark = computed(() => {
    if (!isDarkModeAvailable.value) {
      return false;
    }
    if (colorMode.value === "system") {
      return systemPrefersDark.value;
    }
    return colorMode.value === "dark";
  });

  // Sync html.dark class with isDark state, but only after preset is known.
  // Before that, the FOUC script in index.html manages the class.
  watch(
    isDark,
    (value) => {
      if (isPresetKnown.value) {
        document.documentElement.classList.toggle("dark", value);
      }
    },
    { immediate: true },
  );

  function setActivePreset(withDarkPreset: boolean): void;
  /** @deprecated Pass whether the active preset has a dark variant. */
  function setActivePreset(presetName: string): void;
  function setActivePreset(value: boolean | string): void {
    isPresetKnown.value = true;
    hasDarkPreset.value = typeof value === "string" ? value in darkPresets : value;
    // Force DOM sync now that the preset is known
    document.documentElement.classList.toggle("dark", isDark.value);
    // Persist availability flag so the FOUC script in index.html can check it
    localStorage.setItem(DARK_AVAILABLE_KEY, JSON.stringify(isDarkModeAvailable.value));
  }

  function setColorModeOverride(mode: "light" | "dark"): void {
    colorModeOverride.value = mode;
  }

  function toggle() {
    // Adaptive cycle: first click from "system" always gives a visible change
    // System dark:  system → light → dark → system
    // System light: system → dark → light → system
    const cycle: ColorModeType[] = systemPrefersDark.value ? ["system", "light", "dark"] : ["system", "dark", "light"];
    const currentIndex = cycle.indexOf(colorMode.value);
    colorMode.value = cycle[(currentIndex + 1) % cycle.length];
  }

  const colorModeIcon = computed(() => {
    switch (colorMode.value) {
      case "dark":
        return "moon";
      case "light":
        return "sun";
      default:
        return "desktop-computer";
    }
  });

  return {
    isDark,
    isDarkModeAvailable,
    colorMode,
    colorModeIcon,
    setActivePreset,
    setColorModeOverride,
    toggle,
  };
}

export const useDarkMode = createGlobalState(_useDarkMode);
