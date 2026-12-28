import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Logger } from "@/core/utilities";
import { THEME_SNAPSHOT_REFETCH_TIMEOUT_MS } from "./query";
import { setupThemePreview } from "./theme-preview";
import { useThemeSnapshot } from "./useThemeSnapshot";
import type { IPublishedTheme } from "./types";

const setColorModeOverride = vi.hoisted(() => vi.fn());

vi.mock("@/core/composables/useDarkMode", () => ({ useDarkMode: () => ({ setColorModeOverride }) }));

const PRESET = { light: { "primary-500": "#101010" }, dark: { "primary-500": "#fafafa" } };
const PUBLISHED_PALETTE = { light: { "primary-500": "#ff0000" }, dark: {} };
const OWN_DESIGN = {
  name: "sb-halloween",
  css: ".a{}",
  fonts: ["https://fonts.googleapis.com/css2?family=Creepster", "https://evil.example/font.css"],
  preset: PRESET,
  styles: { tokens: { vc_radius: "4px" } },
};

const fetchMock = vi.fn<(url: string) => Promise<Response>>();

function openTab(query: string): void {
  window.history.replaceState(null, "", `/designer-preview?pageId=page-1${query}`);
}

function answer(body: unknown, status = 200): void {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
}

function shownTheme() {
  return useThemeSnapshot().theme.value;
}

describe("the designer's look in a new tab", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(Logger, "warn").mockImplementation(() => undefined);
    useThemeSnapshot().setPublished({
      storeId: "B2B-store",
      cultureName: "en-US",
      menus: [],
      snapshot: {
        templates: {},
        design: { name: "sb-example", cssUrl: "/x.css", fonts: [], preset: PRESET },
        palette: PUBLISHED_PALETTE,
      },
    } as unknown as IPublishedTheme);
  });

  afterEach(() => {
    const { setBuiltDesign, setDraft, setPublished } = useThemeSnapshot();
    setBuiltDesign(undefined);
    setDraft(undefined);
    setPublished(null);
    fetchMock.mockReset();
    setColorModeOverride.mockReset();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.history.replaceState(null, "", "/");
  });

  it("shows an own design by its drafts, in the designer's color scheme", async () => {
    openTab("&themePreview=a%2Bb&colorScheme=dark");
    answer({ design: OWN_DESIGN, palette: PRESET, styles: { tokens: { vc_radius: "12px" } } });

    await setupThemePreview("B2B-store");

    expect(fetchMock.mock.calls).toEqual([["/api/site-builder/theme/preview?storeId=B2B-store&link=a%2Bb"]]);
    expect(shownTheme()?.design).toEqual({ ...OWN_DESIGN, fonts: [OWN_DESIGN.fonts[0]] });
    expect(shownTheme()?.palette).toEqual(PRESET);
    expect(shownTheme()?.styles).toEqual({ tokens: { vc_radius: "12px" } });
    expect(setColorModeOverride.mock.calls).toEqual([["dark"]]);
  });

  it("shows a bundled design, without the published colors the drafts no longer have", async () => {
    openTab("&themePreview=link&colorScheme=light");
    answer({ design: { name: "soft" } });

    await setupThemePreview("B2B-store");

    expect(shownTheme()?.design).toEqual({ name: "soft", fonts: [] });
    expect(shownTheme()?.palette).toBeUndefined();
    expect(setColorModeOverride.mock.calls).toEqual([["light"]]);
  });

  it.each([
    ["left out", { light: PRESET.light }],
    ["written as null", { light: PRESET.light, dark: null }],
  ])("gives the theme no dark palette when its dark part is %s", async (_, palette) => {
    openTab("&themePreview=link");
    answer({ palette });

    await setupThemePreview("B2B-store");

    expect(shownTheme()?.palette?.light).toEqual(PRESET.light);
    expect(shownTheme()?.palette?.dark).toBeUndefined();
  });

  it("shows the rest of the page as published, not as a draft being edited", async () => {
    openTab("&themePreview=link");
    answer({ design: OWN_DESIGN });

    await setupThemePreview("B2B-store");

    expect(shownTheme()?.design?.name).toBe("sb-halloween");
    expect(shownTheme()?.isDraft).toBe(false);
  });

  it.each([
    ["an address", "https://cdn.example.com/assets/", "https://cdn.example.com/assets/"],
    ["no address", undefined, undefined],
    ["an empty address", "", undefined],
    ["an address that is no text", 1, undefined],
  ])("takes the asset library's base of a store without a published theme from %s", async (_, assetsBaseUrl, base) => {
    useThemeSnapshot().setPublished(null);
    openTab("&themePreview=link");
    answer({ palette: PRESET, assetsBaseUrl });

    await setupThemePreview("B2B-store");

    expect(shownTheme()?.palette).toEqual(PRESET);
    expect(shownTheme()?.assetsBaseUrl).toBe(base);
  });

  it("shows the storefront's own design when the answer names none", async () => {
    openTab("&themePreview=link");
    answer({ palette: PRESET });

    await setupThemePreview("B2B-store");

    expect(shownTheme()?.design).toBeUndefined();
    expect(shownTheme()?.palette).toEqual(PRESET);
    expect(setColorModeOverride).not.toHaveBeenCalled();
  });

  it.each([
    ["the link is expired or foreign", () => answer({}, 404)],
    ["the request fails", () => fetchMock.mockRejectedValueOnce(new TypeError("offline"))],
    ["the answer is not an object", () => answer("text")],
    ["the design has no CSS", () => answer({ design: { ...OWN_DESIGN, css: undefined }, palette: PRESET })],
  ])("leaves the published look and the visitor's color scheme when %s", async (_, respond) => {
    openTab("&themePreview=link&colorScheme=dark");
    respond();

    await setupThemePreview("B2B-store");

    expect(shownTheme()?.design?.name).toBe("sb-example");
    expect(shownTheme()?.palette).toEqual(PUBLISHED_PALETTE);
    expect(shownTheme()?.isDraft).toBe(false);
    expect(setColorModeOverride).not.toHaveBeenCalled();
  });

  it("asks for nothing without a link", async () => {
    openTab("&colorScheme=dark");

    await setupThemePreview("B2B-store");

    expect(fetchMock).not.toHaveBeenCalled();
    expect(setColorModeOverride).not.toHaveBeenCalled();
  });

  it("holds the start for a limited time only, and still applies a late answer", async () => {
    vi.useFakeTimers();
    openTab("&themePreview=link");
    let respond!: (response: Response) => void;
    fetchMock.mockReturnValueOnce(
      new Promise((resolve) => {
        respond = resolve;
      }),
    );

    const ready = setupThemePreview("B2B-store");
    await vi.advanceTimersByTimeAsync(THEME_SNAPSHOT_REFETCH_TIMEOUT_MS);
    await ready;
    expect(shownTheme()?.design?.name).toBe("sb-example");

    vi.useRealTimers();
    respond(new Response(JSON.stringify({ design: OWN_DESIGN })));
    await flushPromises();
    expect(shownTheme()?.design?.name).toBe("sb-halloween");
  });
});
