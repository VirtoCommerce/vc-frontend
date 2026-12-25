import { createGlobalState, useEventBus } from "@vueuse/core";
import { computed, shallowRef } from "vue";
import { getGetWhiteLabelingSettings } from "@/core/api/graphql/whiteLabeling/queries";
import { WHITE_LABELING_FETCHED_SETTINGS_EVENT } from "@/core/constants/modules-events";
import { useThemeSnapshot } from "@/core/theme-snapshot/useThemeSnapshot";
import { Logger, convertToExtendedMenuLink } from "@/core/utilities";
import { useThemeContext } from "./useThemeContext";
import type { WhiteLabelingSettingsType } from "@/core/api/graphql/types";

const whiteLabelingSettings = shallowRef<WhiteLabelingSettingsType>();
const { modulesSettings, themeContext } = useThemeContext();
const { theme } = useThemeSnapshot();

const MODULE_KEYS = {
  ID: "VirtoCommerce.WhiteLabeling",
  ENABLE_STATE: "WhiteLabeling.WhiteLabelingEnabled",
};

const moduleSettings = computed(() => modulesSettings.value?.find((module) => module.moduleId === MODULE_KEYS.ID));
const moduleEnabled = computed(
  () => moduleSettings.value?.settings?.find((item) => item.name === MODULE_KEYS.ENABLE_STATE)?.value,
);

const { emit } = useEventBus(WHITE_LABELING_FETCHED_SETTINGS_EVENT);

function setWhiteLabelingSettings(payload?: WhiteLabelingSettingsType) {
  if (moduleEnabled.value) {
    whiteLabelingSettings.value = payload;
    emit(whiteLabelingSettings.value);
  }
}

interface ILogoPair {
  logoUrl?: string;
  /** None when the source has no logo of its own for dark backgrounds: the light logo shows there too. */
  darkLogoUrl?: string;
}

/**
 * Both logos come from one source, the first with a light logo: white labeling, then the Site Builder theme's brand,
 * then the theme settings. An empty URL counts as none. White labeling fills each field from the organization or
 * from the store, so its logo for dark backgrounds pairs only with a light logo of the same owner.
 */
function pickLogoPair(): ILogoPair {
  const settings = whiteLabelingSettings.value;

  if (settings?.logoUrl) {
    const isSameOwner = !!settings.isOrganizationLogoUploaded === !!settings.isOrganizationSecondaryLogoUploaded;

    return { logoUrl: settings.logoUrl, darkLogoUrl: isSameOwner ? settings.secondaryLogoUrl || undefined : undefined };
  }

  const brand = theme.value?.brand;

  if (brand?.logoUrl) {
    return { logoUrl: brand.logoUrl, darkLogoUrl: brand.secondaryLogoUrl || undefined };
  }

  const themeSettings = themeContext.value?.settings;

  return { logoUrl: themeSettings?.logo_image, darkLogoUrl: themeSettings?.logo_inverted_image || undefined };
}

function _useWhiteLabeling() {
  async function fetchWhiteLabelingSettings(): Promise<void> {
    if (!moduleEnabled.value) {
      return;
    }

    try {
      const settingsData = await getGetWhiteLabelingSettings();
      setWhiteLabelingSettings(settingsData);
    } catch (e) {
      Logger.error(`${_useWhiteLabeling.name}.${fetchWhiteLabelingSettings.name}`, e);
      throw e;
    }
  }

  const logoPair = computed(pickLogoPair);

  return {
    logoUrl: computed(() => logoPair.value.logoUrl),
    secondaryLogoUrl: computed(
      () => whiteLabelingSettings.value?.secondaryLogoUrl || themeContext.value?.settings?.logo_inverted_image,
    ),
    darkLogoUrl: computed(() => logoPair.value.darkLogoUrl),
    footerLinks: computed(() =>
      whiteLabelingSettings.value?.footerLinks?.map((item) => convertToExtendedMenuLink(item)),
    ),
    mainMenuLinks: computed(() =>
      whiteLabelingSettings.value?.mainMenuLinks?.map((item) => convertToExtendedMenuLink(item)),
    ),
    favIcons: computed(() => {
      const favicons = whiteLabelingSettings.value?.favicons;
      const themeFavicon = theme.value?.brand.faviconUrl;

      return !favicons?.length && themeFavicon ? [{ rel: "icon", href: themeFavicon }] : favicons;
    }),
    themePresetName: computed(() => whiteLabelingSettings.value?.themePresetName),
    fetchWhiteLabelingSettings,
    setWhiteLabelingSettings,
    whiteLabelingLogoUrl: computed(() => whiteLabelingSettings.value?.logoUrl),
    isOrganizationLogoUploaded: computed(() => whiteLabelingSettings.value?.isOrganizationLogoUploaded),
    themeFieldsSetByWhiteLabeling: computed(() => {
      const settings = whiteLabelingSettings.value;
      const fields: [string, unknown][] = [
        ["brand.logoUrl", settings?.logoUrl],
        // The dark logo follows the light logo's source, so white-labeling's light logo is what overrides this field.
        ["brand.secondaryLogoUrl", settings?.logoUrl],
        ["brand.faviconUrl", settings?.favicons?.length],
        ["palette", settings?.themePresetName],
        // The main menu replaces only the header's category menu; the icons menu stays the theme's.
        ["menus.header", settings?.mainMenuLinks?.length],
        ["menus.footer", settings?.footerLinks?.length],
      ];
      return fields.filter(([, value]) => !!value).map(([field]) => field);
    }),
  };
}

export const useWhiteLabeling = createGlobalState(_useWhiteLabeling);
