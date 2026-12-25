import { beforeEach, describe, expect, it, vi } from "vitest";
import { useThemeSnapshot } from "@/core/theme-snapshot/useThemeSnapshot";
import { useWhiteLabeling } from "./useWhiteLabeling";
import type { WhiteLabelingSettingsType } from "@/core/api/graphql/types";
import type { IThemeDraft } from "@/core/theme-snapshot";

vi.mock("@/core/api/graphql/whiteLabeling/queries", () => ({ getGetWhiteLabelingSettings: vi.fn() }));

vi.mock("./useThemeContext", async () => {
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

function setWhiteLabeling(settings?: WhiteLabelingSettingsType): void {
  useWhiteLabeling().setWhiteLabelingSettings(settings);
}

const THEME_LOGOS: IThemeDraft = { brand: { logoUrl: "acme.svg", secondaryLogoUrl: "acme-white.svg" } };

describe("useWhiteLabeling", () => {
  beforeEach(() => {
    setWhiteLabeling();
    useThemeSnapshot().setDraft(undefined);
  });

  // White labeling as the backend returns it, each field already the organization's or the store's, and the pair the
  // surfaces show: the logo on light backgrounds, then on dark ones.
  describe("logo pair", () => {
    it.each<[string, WhiteLabelingSettingsType | undefined, IThemeDraft | undefined, [string, string]]>([
      ["row 1, nothing uploaded: the storefront's two logos", undefined, undefined, ["logo.svg", "logo-white.svg"]],
      ["row 2, the store's logo: it on both", { logoUrl: "store.svg" }, undefined, ["store.svg", "store.svg"]],
      [
        "row 3, the store's two logos: the store's pair",
        { logoUrl: "store.svg", secondaryLogoUrl: "store-white.svg" },
        undefined,
        ["store.svg", "store-white.svg"],
      ],
      [
        "row 4, the organization's logo: it on both",
        { logoUrl: "org.svg", isOrganizationLogoUploaded: true },
        undefined,
        ["org.svg", "org.svg"],
      ],
      [
        "row 5, the organization's logo with the store's two: the organization's on both",
        {
          logoUrl: "org.svg",
          secondaryLogoUrl: "store-white.svg",
          isOrganizationLogoUploaded: true,
          isOrganizationSecondaryLogoUploaded: false,
        },
        undefined,
        ["org.svg", "org.svg"],
      ],
      [
        "row 6, the organization's two logos: the organization's pair, with a theme too",
        {
          logoUrl: "org.svg",
          secondaryLogoUrl: "org-white.svg",
          isOrganizationLogoUploaded: true,
          isOrganizationSecondaryLogoUploaded: true,
        },
        THEME_LOGOS,
        ["org.svg", "org-white.svg"],
      ],
      [
        "row 7, the store's logo with the organization's logo for dark backgrounds: the store's on both",
        {
          logoUrl: "store.svg",
          secondaryLogoUrl: "org-white.svg",
          isOrganizationLogoUploaded: false,
          isOrganizationSecondaryLogoUploaded: true,
        },
        undefined,
        ["store.svg", "store.svg"],
      ],
      [
        "row 8, a logo for dark backgrounds alone: the next source's pair",
        { secondaryLogoUrl: "store-white.svg" },
        undefined,
        ["logo.svg", "logo-white.svg"],
      ],
      ["row 9, the theme's logo: it on both", undefined, { brand: { logoUrl: "acme.svg" } }, ["acme.svg", "acme.svg"]],
      ["row 10, the theme's two logos: the theme's pair", undefined, THEME_LOGOS, ["acme.svg", "acme-white.svg"]],
      [
        "row 11, the store's logo with the theme's two: the store's on both",
        { logoUrl: "store.svg" },
        THEME_LOGOS,
        ["store.svg", "store.svg"],
      ],
      [
        "an empty logo counts as none: the next source's pair",
        { logoUrl: "", secondaryLogoUrl: "store-white.svg" },
        undefined,
        ["logo.svg", "logo-white.svg"],
      ],
      [
        "an empty logo with the theme's two counts as none: the theme's pair",
        { logoUrl: "", secondaryLogoUrl: "store-white.svg" },
        THEME_LOGOS,
        ["acme.svg", "acme-white.svg"],
      ],
      [
        "an empty logo for dark backgrounds counts as none: the light logo on both",
        { logoUrl: "store.svg", secondaryLogoUrl: "" },
        undefined,
        ["store.svg", "store.svg"],
      ],
      [
        "an empty theme's logo for dark backgrounds counts as none: the theme's light logo on both",
        undefined,
        { brand: { logoUrl: "acme.svg", secondaryLogoUrl: "" } },
        ["acme.svg", "acme.svg"],
      ],
    ])("%s", (_, whiteLabeling, theme, pair) => {
      setWhiteLabeling(whiteLabeling);
      useThemeSnapshot().setDraft(theme);
      const { logoUrl, darkLogoUrl } = useWhiteLabeling();

      expect([logoUrl.value, darkLogoUrl.value ?? logoUrl.value]).toEqual(pair);
    });
  });

  describe("secondaryLogoUrl", () => {
    it("takes the storefront's logo for dark backgrounds over an empty white-labeling one", () => {
      setWhiteLabeling({ secondaryLogoUrl: "" });

      expect(useWhiteLabeling().secondaryLogoUrl.value).toBe("logo-white.svg");
    });
  });

  describe("darkLogoUrl", () => {
    it("takes the storefront's logo for dark backgrounds with the storefront's own logo", () => {
      const { logoUrl, darkLogoUrl } = useWhiteLabeling();

      expect(logoUrl.value).toBe("logo.svg");
      expect(darkLogoUrl.value).toBe("logo-white.svg");
    });

    it("takes the store's logo for dark backgrounds with the store's white-labeling logo", () => {
      setWhiteLabeling({ logoUrl: "store.svg", secondaryLogoUrl: "store-white.svg" });

      expect(useWhiteLabeling().darkLogoUrl.value).toBe("store-white.svg");
    });

    it("takes none with an organization's logo, so the organization's logo stays", () => {
      setWhiteLabeling({ logoUrl: "org.svg", secondaryLogoUrl: "store-white.svg", isOrganizationLogoUploaded: true });

      expect(useWhiteLabeling().darkLogoUrl.value).toBeUndefined();
    });

    it("takes none with a theme's logo that has no logo for dark backgrounds", () => {
      useThemeSnapshot().setDraft({ brand: { logoUrl: "acme.svg" } });
      const { logoUrl, darkLogoUrl } = useWhiteLabeling();

      expect(logoUrl.value).toBe("acme.svg");
      expect(darkLogoUrl.value).toBeUndefined();
    });

    it("takes the theme's logo for dark backgrounds with the theme's logo", () => {
      useThemeSnapshot().setDraft({ brand: { logoUrl: "acme.svg", secondaryLogoUrl: "acme-white.svg" } });

      expect(useWhiteLabeling().darkLogoUrl.value).toBe("acme-white.svg");
    });
  });

  describe("themeFieldsSetByWhiteLabeling", () => {
    it("names nothing without white-labeling", () => {
      expect(useWhiteLabeling().themeFieldsSetByWhiteLabeling.value).toEqual([]);
    });

    it("names the header's menus for a main menu and the footer's for footer links", () => {
      const link = { title: "Shop", url: "/shop", priority: 0, childItems: [] };
      setWhiteLabeling({ logoUrl: "store.svg", mainMenuLinks: [link], footerLinks: [link] });

      expect(useWhiteLabeling().themeFieldsSetByWhiteLabeling.value).toEqual([
        "brand.logoUrl",
        "brand.secondaryLogoUrl",
        "menus.header",
        "menus.footer",
      ]);
    });

    it.each([
      ["a store's", { logoUrl: "store.svg" }],
      [
        "an organization's",
        { logoUrl: "org.svg", secondaryLogoUrl: "store-white.svg", isOrganizationLogoUploaded: true },
      ],
    ])(
      "names the logo for dark backgrounds for %s light logo, as the header and the footer then never show the theme's",
      (_, settings) => {
        useThemeSnapshot().setDraft({ brand: { logoUrl: "acme.svg", secondaryLogoUrl: "acme-white.svg" } });
        setWhiteLabeling(settings);
        const { darkLogoUrl, themeFieldsSetByWhiteLabeling } = useWhiteLabeling();

        expect(darkLogoUrl.value).not.toBe("acme-white.svg");
        expect(themeFieldsSetByWhiteLabeling.value).toEqual(["brand.logoUrl", "brand.secondaryLogoUrl"]);
      },
    );

    it("does not name the logo for dark backgrounds for white-labeling's logo for dark backgrounds alone, which never shows", () => {
      useThemeSnapshot().setDraft({ brand: { logoUrl: "acme.svg", secondaryLogoUrl: "acme-white.svg" } });
      setWhiteLabeling({ secondaryLogoUrl: "store-white.svg" });
      const { darkLogoUrl, themeFieldsSetByWhiteLabeling } = useWhiteLabeling();

      expect(darkLogoUrl.value).toBe("acme-white.svg");
      expect(themeFieldsSetByWhiteLabeling.value).toEqual([]);
    });

    it("does not name the logo for dark backgrounds without a white-labeling logo", () => {
      useThemeSnapshot().setDraft({ brand: { logoUrl: "acme.svg", secondaryLogoUrl: "acme-white.svg" } });
      setWhiteLabeling({ favicons: [{ rel: "icon", href: "store.ico" }] });
      const { darkLogoUrl, themeFieldsSetByWhiteLabeling } = useWhiteLabeling();

      expect(darkLogoUrl.value).toBe("acme-white.svg");
      expect(themeFieldsSetByWhiteLabeling.value).toEqual(["brand.faviconUrl"]);
    });

    it("does not name a menu white-labeling leaves empty", () => {
      setWhiteLabeling({ mainMenuLinks: [], footerLinks: [] });

      expect(useWhiteLabeling().themeFieldsSetByWhiteLabeling.value).toEqual([]);
    });
  });
});
