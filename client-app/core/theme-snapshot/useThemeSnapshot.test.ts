import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IPublishedTheme, IThemeDraft } from "./types";

const THEME: IPublishedTheme = {
  storeId: "B2B-store",
  cultureName: "en-US",
  publication: 1,
  snapshot: { format: 1, publication: 1, cultureName: "en-US", templates: {} },
  menus: [],
};

async function loadThemeSnapshot() {
  vi.resetModules();
  const { useThemeSnapshot } = await import("./useThemeSnapshot");
  return useThemeSnapshot();
}

describe("useThemeSnapshot", () => {
  describe("hasNoTheme", () => {
    beforeEach(() => {
      vi.resetModules();
    });

    it("is false until a snapshot is accepted, and after a failed request", async () => {
      const { hasNoTheme, setFailed } = await loadThemeSnapshot();
      expect(hasNoTheme.value).toBe(false);

      setFailed();
      expect(hasNoTheme.value).toBe(false);
    });

    it("is true once the store turns out to have no theme, until a theme is accepted", async () => {
      const { hasNoTheme, setPublished } = await loadThemeSnapshot();

      setPublished(null);
      expect(hasNoTheme.value).toBe(true);

      setPublished(THEME);
      expect(hasNoTheme.value).toBe(false);
    });

    it("is false while the designer sends a draft", async () => {
      const { hasNoTheme, setPublished, setDraft } = await loadThemeSnapshot();
      setPublished(null);

      setDraft({ brand: { logoUrl: "acme.svg" } });

      expect(hasNoTheme.value).toBe(false);
    });

    it("stays true for the look of a signed preview link, which shows all the same", async () => {
      const { hasNoTheme, theme, setPublished, setDraft } = await loadThemeSnapshot();
      const look = { palette: { light: { color_primary_500: "#look" } }, styles: { shadow: "none" } } as const;
      setPublished(null);

      setDraft({ ...look, design: { name: "soft", fonts: [] }, isLookOnly: true });

      expect(hasNoTheme.value).toBe(true);
      expect(theme.value).toMatchObject({ ...look, design: { name: "soft" } });
    });
  });

  describe("a fork's boot that keeps a late snapshot for the next navigation", () => {
    interface ILateSnapshotApi {
      setLate(value: IPublishedTheme | null): void;
      promoteLate(): boolean;
    }

    it("shows it at once, and leaves nothing to the navigation", async () => {
      const snapshot = await loadThemeSnapshot();
      const { setLate, promoteLate }: ILateSnapshotApi = snapshot;
      snapshot.setFailed(true);

      setLate(THEME);
      expect(snapshot.published.value).toEqual(THEME);
      expect(snapshot.hasFailed.value).toBe(false);
      expect(snapshot.isRejected.value).toBe(false);

      expect(promoteLate()).toBe(false);
      expect(snapshot.published.value).toEqual(THEME);
    });
  });

  describe("isRejected", () => {
    it("stays after a later failure of another kind, until a snapshot is accepted", async () => {
      const { isRejected, setFailed, setPublished } = await loadThemeSnapshot();

      setFailed(true);
      setFailed();
      expect(isRejected.value).toBe(true);

      setPublished(null);
      expect(isRejected.value).toBe(false);
    });
  });

  describe("theme palette", () => {
    const PUBLISHED_PALETTE = { light: { color_primary_500: "#published" } };

    it("takes the draft's palette, the published one when the draft leaves it out, and none for a null one", async () => {
      const { theme, setPublished, setDraft } = await loadThemeSnapshot();
      setPublished({ ...THEME, snapshot: { ...THEME.snapshot, palette: PUBLISHED_PALETTE } });

      setDraft({ brand: {} });
      expect(theme.value?.palette).toEqual(PUBLISHED_PALETTE);

      setDraft({ palette: { light: { color_primary_500: "#draft" } } });
      expect(theme.value?.palette).toEqual({ light: { color_primary_500: "#draft" } });

      setDraft({ palette: null });
      expect(theme.value?.palette).toBeUndefined();
    });

    it("takes the shown own design's preset, and the theme's palette again once it is gone", async () => {
      const { theme, setPublished, setShownDesign } = await loadThemeSnapshot();
      const preset = { light: { color_primary_500: "#ocean" } };
      setPublished({ ...THEME, snapshot: { ...THEME.snapshot, palette: PUBLISHED_PALETTE } });

      setShownDesign({ name: "sb-ocean", fonts: [], preset });
      expect(theme.value?.palette).toEqual(preset);

      setShownDesign(undefined);
      expect(theme.value?.palette).toEqual(PUBLISHED_PALETTE);
    });
  });

  describe("theme styles", () => {
    const PUBLISHED_STYLES = { tokens: { vc_radius: "4px" } };

    it("takes the draft's styles, the published ones when the draft leaves them out, and none for null", async () => {
      const { theme, setPublished, setDraft } = await loadThemeSnapshot();
      setPublished({ ...THEME, snapshot: { ...THEME.snapshot, styles: PUBLISHED_STYLES } });

      setDraft({ brand: {} });
      expect(theme.value?.styles).toEqual(PUBLISHED_STYLES);

      setDraft({ styles: { tokens: { vc_radius: "12px" } } });
      expect(theme.value?.styles).toEqual({ tokens: { vc_radius: "12px" } });

      setDraft({ styles: null });
      expect(theme.value?.styles).toBeUndefined();
    });

    it("takes the shown own design's styles, none when it has none, and the theme's again once it is gone", async () => {
      const { theme, setPublished, setShownDesign } = await loadThemeSnapshot();
      const design = { name: "sb-ocean", css: "", fonts: [], preset: { light: {} } };
      setPublished({ ...THEME, snapshot: { ...THEME.snapshot, styles: PUBLISHED_STYLES } });

      setShownDesign({ ...design, styles: { shadow: "none" } });
      expect(theme.value?.styles).toEqual({ shadow: "none" });

      setShownDesign(design);
      expect(theme.value?.styles).toBeUndefined();

      setShownDesign(undefined);
      expect(theme.value?.styles).toEqual(PUBLISHED_STYLES);
    });
  });

  describe("theme design", () => {
    const PUBLISHED = { name: "sb-published", cssUrl: "/published.css", fonts: [], preset: { light: {} } };
    const OWN_DESIGN = { name: "sb-draft", css: "", fonts: [], preset: { light: {} } };

    it("shows a version with the published design, and a draft with the built one again", async () => {
      const { theme, setPublished, setOwnDesign, setDraft } = await loadThemeSnapshot();
      setPublished({ ...THEME, snapshot: { ...THEME.snapshot, design: PUBLISHED } });
      setOwnDesign(OWN_DESIGN);

      setDraft({ isVersion: true, design: null });
      expect(theme.value?.design?.name).toBe("sb-published");

      setDraft({});
      expect(theme.value?.design?.name).toBe("sb-draft");
    });
  });

  describe("theme customSections", () => {
    const TYPE = {
      format: 1 as const,
      name: "Stats",
      schema: { settings: [{ id: "title", type: "string" }] },
      template: "<section>{{ settings.title }}</section>",
      css: "",
    };

    it("takes the draft's types in place of every published one, and the published ones when the draft leaves them out", async () => {
      const { theme, setPublished, setDraft } = await loadThemeSnapshot();
      setPublished({ ...THEME, snapshot: { ...THEME.snapshot, customSections: { "custom-stats": TYPE } } });
      expect(Object.keys(theme.value?.customSections ?? {})).toEqual(["custom-stats"]);

      setDraft({ brand: {} });
      expect(Object.keys(theme.value?.customSections ?? {})).toEqual(["custom-stats"]);

      setDraft({ customSections: { "custom-hero": TYPE } });
      expect(Object.keys(theme.value?.customSections ?? {})).toEqual(["custom-hero"]);

      setDraft({ customSections: {} });
      expect(theme.value?.customSections).toEqual({});
    });

    it("names the asset library only as the published snapshot does", async () => {
      const { theme, setPublished, setDraft } = await loadThemeSnapshot();
      setPublished({ ...THEME, snapshot: { ...THEME.snapshot, assetsBaseUrl: "https://cdn/published" } });
      expect(theme.value?.assetsBaseUrl).toBe("https://cdn/published");

      const draftNamingAnother = { brand: {}, assetsBaseUrl: "https://evil.example/" };
      setDraft(draftNamingAnother);
      expect(theme.value?.assetsBaseUrl).toBe("https://cdn/published");
    });

    it("takes the draft's asset library for a store whose published snapshot names none, as before its first publication", async () => {
      const { theme, setPublished, setDraft } = await loadThemeSnapshot();
      setPublished(null);

      setDraft({ customSections: {}, assetsBaseUrl: "https://cdn/draft" });
      expect(theme.value?.assetsBaseUrl).toBe("https://cdn/draft");

      const draftWithAnotherShape = { customSections: {}, assetsBaseUrl: 1 };
      setDraft(draftWithAnotherShape as unknown as IThemeDraft);
      expect(theme.value?.assetsBaseUrl).toBeUndefined();
    });

    it.each([[""], [1]])("names no asset library for a snapshot base of %j", async (assetsBaseUrl) => {
      const { theme, setPublished } = await loadThemeSnapshot();
      setPublished({ ...THEME, snapshot: { ...THEME.snapshot, assetsBaseUrl: assetsBaseUrl as string } });

      expect(theme.value?.assetsBaseUrl).toBeUndefined();
    });

    it("is empty for a snapshot without custom sections", async () => {
      const { theme, setPublished } = await loadThemeSnapshot();
      setPublished(THEME);

      expect(theme.value?.customSections).toEqual({});
    });
  });
});
