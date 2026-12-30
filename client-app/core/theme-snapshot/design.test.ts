import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope } from "vue";
import { useThemeContext } from "@/core/composables/useThemeContext";
import { Logger } from "@/core/utilities";
import { setupThemeDesign } from "./design";
import { publishTheme } from "./published-theme.mock";
import { THEME_SNAPSHOT_REFETCH_TIMEOUT_MS } from "./query";
import { useThemeSnapshot } from "./useThemeSnapshot";
import type { IThemeOwnDesign } from "./types";
import type { StoreResponseType } from "@/core/api/graphql/types";
import type { EffectScope } from "vue";

const { loadDesignChunk, loadDesignFonts } = vi.hoisted(() => ({
  loadDesignChunk: vi.fn<(name: string) => Promise<boolean>>(),
  loadDesignFonts: vi.fn(),
}));

vi.mock("@/core/utilities/design", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  DESIGN_NAMES: ["soft", "aurora"],
  loadDesignChunk,
  loadDesignFonts,
}));

describe("setupThemeDesign with a bundled design the theme picks", () => {
  let scope: EffectScope;

  async function setup(bundledDesign: string): Promise<void> {
    document.documentElement.dataset.design = bundledDesign;
    scope = effectScope();
    await scope.run(() => setupThemeDesign(bundledDesign, () => false));
  }

  beforeEach(() => {
    vi.clearAllMocks();
    useThemeContext().setThemeContext({ id: "test-store", settings: {} } as unknown as StoreResponseType);
    publishTheme({ design: { name: "aurora", fonts: [] } });
  });

  afterEach(() => {
    scope.stop();
    useThemeSnapshot().setPublished(null);
    useThemeSnapshot().setShownDesign(undefined);
    vi.restoreAllMocks();
  });

  it("shows it with its fonts once its styles are in", async () => {
    loadDesignChunk.mockResolvedValue(true);

    await setup("soft");

    expect(document.documentElement.dataset.design).toBe("aurora");
    expect(loadDesignFonts).toHaveBeenCalledExactlyOnceWith("aurora");
  });

  it("keeps the storefront's design and fonts when its styles fail to load", async () => {
    loadDesignChunk.mockImplementation(async (name) => name !== "aurora");

    await setup("soft");

    expect(document.documentElement.dataset.design).toBe("soft");
    expect(loadDesignFonts).not.toHaveBeenCalled();
  });

  it("keeps the storefront's design for a name that is not bundled", async () => {
    vi.spyOn(Logger, "warn").mockImplementation(() => undefined);
    publishTheme({ design: { name: "ghost", fonts: [] } });

    await setup("soft");

    expect(document.documentElement.dataset.design).toBe("soft");
    expect(loadDesignChunk).not.toHaveBeenCalled();
  });

  it("ignores one replaced while its styles were loading", async () => {
    let finishAurora!: (isLoaded: boolean) => void;
    loadDesignChunk.mockImplementation(async (name) =>
      name === "aurora" ? new Promise<boolean>((resolve) => (finishAurora = resolve)) : true,
    );
    const ready = setup("soft");

    publishTheme({ design: { name: "classic", fonts: [] } });
    await flushPromises();
    expect(document.documentElement.dataset.design).toBe("classic");

    finishAurora(true);
    await ready;

    expect(document.documentElement.dataset.design).toBe("classic");
    expect(loadDesignFonts).toHaveBeenCalledExactlyOnceWith("classic");
  });
});

describe("setupThemeDesign with the theme's own design", () => {
  const OCEAN: IThemeOwnDesign = {
    name: "sb-ocean",
    cssUrl: "https://shop.example/api/site-builder/theme/css/ocean.css",
    fonts: ["https://fonts.googleapis.com/css2?family=Lora"],
    preset: { light: { color_primary_500: "#ocean" }, dark: {} },
  };
  const FOREST: IThemeOwnDesign = {
    ...OCEAN,
    name: "sb-forest",
    cssUrl: "https://shop.example/api/site-builder/theme/css/forest.css",
  };

  let scope: EffectScope;

  function setup(hasWhiteLabelingPreset = false): Promise<void> {
    scope = effectScope();
    return scope.run(() => setupThemeDesign("soft", () => hasWhiteLabelingPreset))!;
  }

  function getLinks(): HTMLLinkElement[] {
    return Array.from(document.head.querySelectorAll<HTMLLinkElement>("link[data-theme-design]"));
  }

  async function settleLink(type: "load" | "error"): Promise<void> {
    getLinks()[0].dispatchEvent(new Event(type));
    await flushPromises();
  }

  function getInlineCss(): string | null | undefined {
    return document.head.querySelector("style[data-theme-design]")?.textContent;
  }

  function shownAttributes(): (string | undefined)[] {
    const { design, preset } = document.documentElement.dataset;
    return [design, preset];
  }

  beforeEach(() => {
    vi.clearAllMocks();
    loadDesignChunk.mockResolvedValue(true);
    useThemeContext().setThemeContext({ id: "test-store", settings: {} } as unknown as StoreResponseType);
    document.documentElement.dataset.design = "soft";
    document.documentElement.dataset.preset = "coffee";
    publishTheme({ design: OCEAN });
  });

  afterEach(() => {
    scope.stop();
    useThemeSnapshot().setPublished(null);
    useThemeSnapshot().setOwnDesign(undefined);
    useThemeSnapshot().setShownDesign(undefined);
    // Forgets the CSS that failed: the state lives as long as the file.
    useThemeSnapshot().rejectDesign("");
    document.head.querySelectorAll("[data-theme-design]").forEach((element) => element.remove());
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("shows it with its preset and fonts once its CSS has loaded", async () => {
    const ready = setup();
    await flushPromises();
    expect(getLinks().map((link) => link.href)).toEqual([OCEAN.cssUrl]);
    expect(shownAttributes()).toEqual(["soft", "coffee"]);
    expect(useThemeSnapshot().shownDesign.value).toBeUndefined();

    await settleLink("load");
    await ready;

    expect(shownAttributes()).toEqual(["sb-ocean", "sb-ocean"]);
    expect(useThemeSnapshot().shownDesign.value).toEqual(OCEAN);
    expect(loadDesignFonts).toHaveBeenCalledExactlyOnceWith("sb-ocean", OCEAN.fonts);
  });

  it("holds the start for a limited time only, and still shows a design whose CSS loads later", async () => {
    vi.useFakeTimers();
    const onReady = vi.fn();
    void setup().then(onReady);
    await vi.advanceTimersByTimeAsync(THEME_SNAPSHOT_REFETCH_TIMEOUT_MS - 1);
    expect(onReady).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(onReady).toHaveBeenCalledOnce();
    expect(shownAttributes()).toEqual(["soft", "coffee"]);

    vi.useRealTimers();
    await settleLink("load");

    expect(shownAttributes()).toEqual(["sb-ocean", "sb-ocean"]);
  });

  it("keeps the bundled design and drops the theme's one when its CSS fails to load", async () => {
    vi.spyOn(Logger, "warn").mockImplementation(() => undefined);
    const ready = setup();
    await settleLink("error");
    await ready;

    expect(shownAttributes()).toEqual(["soft", "coffee"]);
    expect(useThemeSnapshot().shownDesign.value).toBeUndefined();
    expect(useThemeSnapshot().theme.value?.design).toBeUndefined();
    expect(getLinks()).toEqual([]);
  });

  it("brings the bundled design and the active preset back when a new design's CSS fails to load", async () => {
    vi.spyOn(Logger, "warn").mockImplementation(() => undefined);
    useThemeContext().themeContext.value.activePresetName = "coffee";
    void setup();
    await settleLink("load");

    publishTheme({ design: FOREST });
    await flushPromises();
    await settleLink("error");

    expect(shownAttributes()).toEqual(["soft", "coffee"]);
    expect(useThemeSnapshot().shownDesign.value).toBeUndefined();
  });

  it("ignores a design replaced while its CSS was loading, and shows it when it is published again", async () => {
    void setup();
    await flushPromises();
    const [staleLink] = getLinks();

    publishTheme({ design: FOREST });
    await flushPromises();
    staleLink.dispatchEvent(new Event("load"));
    await flushPromises();

    expect(shownAttributes()).toEqual(["soft", "coffee"]);
    expect(useThemeSnapshot().theme.value?.design?.name).toBe("sb-forest");

    await settleLink("load");
    expect(shownAttributes()).toEqual(["sb-forest", "sb-forest"]);

    publishTheme({ design: OCEAN });
    await flushPromises();
    await settleLink("load");
    expect(shownAttributes()).toEqual(["sb-ocean", "sb-ocean"]);
  });

  it("shows the latest preset and styles of a design published again while its CSS was loading", async () => {
    const latest: IThemeOwnDesign = {
      ...OCEAN,
      preset: { light: { color_primary_500: "#lagoon" }, dark: {} },
      styles: { shadow: "none" },
    };
    void setup();
    await flushPromises();

    publishTheme({ design: latest });
    await flushPromises();
    expect(getLinks()).toHaveLength(1);
    await settleLink("load");

    expect(useThemeSnapshot().shownDesign.value).toEqual(latest);
  });

  it("applies the new preset of a shown design without loading its CSS again", async () => {
    void setup();
    await settleLink("load");
    const [link] = getLinks();
    const preset = { light: { color_primary_500: "#lagoon" }, dark: {} };

    publishTheme({ design: { ...OCEAN, preset } });
    await flushPromises();

    expect(useThemeSnapshot().shownDesign.value?.preset).toEqual(preset);
    expect(getLinks()).toHaveLength(1);
    expect(getLinks()[0]).toBe(link);
  });

  it("shows a signed link's design from its inline CSS at once, until the published one's CSS has loaded", async () => {
    const lake = { name: "sb-lake", css: ".lake {}", fonts: [], preset: OCEAN.preset };
    useThemeSnapshot().setOwnDesign(lake);

    await setup();

    expect(shownAttributes()).toEqual(["sb-lake", "sb-lake"]);
    expect(getInlineCss()).toBe(lake.css);
    expect(getLinks()).toEqual([]);

    useThemeSnapshot().setOwnDesign(undefined);
    await flushPromises();
    expect(getInlineCss()).toBe(lake.css);

    await settleLink("load");
    expect(shownAttributes()).toEqual(["sb-ocean", "sb-ocean"]);
    expect(getInlineCss()).toBeUndefined();
  });

  it("shows classic when it gives way to the storefront's design and no styles load", async () => {
    void setup();
    await settleLink("load");
    loadDesignChunk.mockResolvedValue(false);

    publishTheme();
    await flushPromises();

    expect(document.documentElement.dataset.design).toBe("classic");
  });

  it("leaves the preset that white-labeling chose", async () => {
    void setup(true);
    await settleLink("load");

    expect(shownAttributes()).toEqual(["sb-ocean", "coffee"]);
  });

  it("changes nothing for a theme without a design", async () => {
    publishTheme();

    await setup();

    expect(shownAttributes()).toEqual(["soft", "coffee"]);
    expect(getLinks()).toEqual([]);
    expect(loadDesignChunk).not.toHaveBeenCalled();
    expect(loadDesignFonts).not.toHaveBeenCalled();
  });
});
