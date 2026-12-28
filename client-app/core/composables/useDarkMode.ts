import { createGlobalState, useEventListener, useLocalStorage, useMediaQuery } from "@vueuse/core";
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
  const isPresetKnown = ref(false);
  const hasDarkPreset = ref(false);

  const isDarkModeAvailable = computed(() => hasDarkPreset.value);

  const isDark = computed(() => {
    if (!isDarkModeAvailable.value) {
      return false;
    }
    const mode = colorModeOverride.value ?? storedMode.value;
    if (mode === "system") {
      return systemPrefersDark.value;
    }
    return mode === "dark";
  });

  let isPrinting = false;

  // Sync html.dark class with isDark state, but only after preset is known.
  // Before that, the FOUC script in index.html manages the class.
  function syncDarkClass() {
    if (isPresetKnown.value) {
      document.documentElement.classList.toggle("dark", isDark.value && !isPrinting);
    }
  }

  watch(isDark, syncDarkClass, { immediate: true });

  // Paper is white and the print dialog drops backgrounds by default, which would leave the dark theme's light text.
  useEventListener("beforeprint", () => {
    isPrinting = true;
    syncDarkClass();
  });
  useEventListener("afterprint", () => {
    isPrinting = false;
    syncDarkClass();
  });

  function setActivePreset(withDarkPreset: boolean): void;
  /** @deprecated Pass whether the active preset has a dark variant. */
  function setActivePreset(presetName: string): void;
  function setActivePreset(value: boolean | string): void {
    isPresetKnown.value = true;
    hasDarkPreset.value = typeof value === "string" ? value in darkPresets : value;
    // Force DOM sync now that the preset is known
    syncDarkClass();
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
    const currentIndex = cycle.indexOf(storedMode.value);
    storedMode.value = cycle[(currentIndex + 1) % cycle.length];
  }

  const colorModeIcon = computed(() => {
    switch (storedMode.value) {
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
    colorMode: storedMode,
    colorModeIcon,
    setActivePreset,
    setColorModeOverride,
    toggle,
  };
}

export const useDarkMode = createGlobalState(_useDarkMode);
