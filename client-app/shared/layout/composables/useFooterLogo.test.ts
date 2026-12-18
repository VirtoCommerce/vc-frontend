import { beforeEach, describe, expect, it, vi } from "vitest";
import { useWhiteLabeling } from "@/core/composables/useWhiteLabeling";
import { useThemeSnapshot } from "@/core/theme-snapshot/useThemeSnapshot";
import { useFooterLogo } from "./useFooterLogo";
import type { WhiteLabelingSettingsType } from "@/core/api/graphql/types";
import type { IThemeDraft } from "@/core/theme-snapshot";

const siteBuilder = vi.hoisted(() => ({ isEnabled: true }));

vi.mock("@/core/theme-snapshot/enabled", () => ({ isSiteBuilderEnabled: () => siteBuilder.isEnabled }));
vi.mock("@/core/api/graphql/whiteLabeling/queries", () => ({ getGetWhiteLabelingSettings: vi.fn() }));
vi.mock("@/core/composables/useThemeContext", async () => {
  const { computed } = await import("vue");

  return {
    useThemeContext: () => ({
      modulesSettings: computed(() => [
        {
          moduleId: "VirtoCommerce.WhiteLabeling",
          settings: [{ name: "WhiteLabeling.WhiteLabelingEnabled", value: true }],
        },
      ]),
      themeContext: computed(() => ({ settings: { logo_image: "logo.svg", logo_inverted_image: "logo-white.svg" } })),
    }),
  };
});

const THEME_LOGOS: IThemeDraft = { brand: { logoUrl: "acme.svg", secondaryLogoUrl: "acme-white.svg" } };

describe("useFooterLogo", () => {
  beforeEach(() => {
    siteBuilder.isEnabled = true;
    useWhiteLabeling().setWhiteLabelingSettings();
    useThemeSnapshot().setDraft(undefined);
  });

  it.each<[string, WhiteLabelingSettingsType | undefined, IThemeDraft | undefined, string]>([
    [
      "the storefront's logo for dark backgrounds without white-labeling or a theme",
      undefined,
      undefined,
      "logo-white.svg",
    ],
    ["the theme's logo for dark backgrounds with the theme's logo", undefined, THEME_LOGOS, "acme-white.svg"],
    [
      "the theme's light logo when the theme has none for dark backgrounds",
      undefined,
      { brand: { logoUrl: "acme.svg" } },
      "acme.svg",
    ],
    [
      "white-labeling's logo for dark backgrounds with white-labeling's logo",
      { logoUrl: "store.svg", secondaryLogoUrl: "store-white.svg" },
      THEME_LOGOS,
      "store-white.svg",
    ],
    [
      "white-labeling's light logo, never the theme's for dark backgrounds",
      { logoUrl: "store.svg" },
      THEME_LOGOS,
      "store.svg",
    ],
    [
      "an organization's logo, never a logo for dark backgrounds that may be the store's",
      { logoUrl: "org.svg", secondaryLogoUrl: "store-white.svg", isOrganizationLogoUploaded: true },
      THEME_LOGOS,
      "org.svg",
    ],
  ])("shows %s", (_, whiteLabeling, theme, expected) => {
    useWhiteLabeling().setWhiteLabelingSettings(whiteLabeling);
    useThemeSnapshot().setDraft(theme);

    expect(useFooterLogo().footerLogoUrl.value).toBe(expected);
  });

  it("shows white-labeling's light logo without Site Builder, never the storefront's logo for dark backgrounds", () => {
    siteBuilder.isEnabled = false;
    useWhiteLabeling().setWhiteLabelingSettings({ logoUrl: "store.svg" });

    expect(useFooterLogo().footerLogoUrl.value).toBe("store.svg");
  });

  it.each([true, false])(
    "ignores white-labeling's logo for dark backgrounds without its light logo, Site Builder on: %s",
    (isEnabled) => {
      siteBuilder.isEnabled = isEnabled;
      useWhiteLabeling().setWhiteLabelingSettings({ secondaryLogoUrl: "store-white.svg" });

      expect(useFooterLogo().footerLogoUrl.value).toBe("logo-white.svg");
    },
  );

  it("shows an organization's logo for a store without a theme, never a store's logo for dark backgrounds", () => {
    useThemeSnapshot().setPublished(null);
    useWhiteLabeling().setWhiteLabelingSettings({
      logoUrl: "org.svg",
      secondaryLogoUrl: "store-white.svg",
      isOrganizationLogoUploaded: true,
    });

    expect(useFooterLogo().footerLogoUrl.value).toBe("org.svg");
  });
});
