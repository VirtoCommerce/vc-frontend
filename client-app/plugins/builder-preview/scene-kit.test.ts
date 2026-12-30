import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp, h, ref } from "vue";
import { createI18n } from "vue-i18n";
import { createMemoryHistory, createRouter } from "vue-router";
import * as uiKit from "@/ui-kit/components";
import { answerDesignGallery } from "./scene-kit";
import type { App, Component } from "vue";

vi.mock("@/core/composables/useWhiteLabeling", () => ({
  useWhiteLabeling: () => ({ logoUrl: ref("/logo.svg"), darkLogoUrl: ref() }),
}));

// Vitest reads a stylesheet as an empty string.
vi.mock("@/designs/soft/index.scss?inline", () => ({ default: 'html[data-design="soft"] .soft-rule { color: red; }' }));

const INTER = "https://fonts.googleapis.com/css2?family=Inter:wght@400&display=swap";
const LORA = "https://fonts.googleapis.com/css2?family=Lora";

function createStorefront(): App {
  const app = createApp({ setup: () => () => null });
  app.use(createI18n({ legacy: false, locale: "en", messages: { en: {} }, missingWarn: false, fallbackWarn: false }));
  app.use(createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] }));
  app.config.globalProperties.$context = { storeName: "Store" } as never;
  Object.entries(uiKit).forEach(([name, component]) => app.component(name, component as Component));

  return app;
}

describe("answerDesignGallery", () => {
  const fetchMock = vi.fn<(url: string) => Promise<Response>>();
  const post = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockImplementation((url) =>
      Promise.resolve(new Response(`@font-face { font-family: "${new URL(url).searchParams.get("family")}"; }`)),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  function askLook(fonts?: string[]): Promise<void> {
    return answerDesignGallery(
      createStorefront(),
      {
        type: "sceneLook",
        id: "scene-1",
        preset: { color_primary_500: "#f00" },
        styles: { fonts: [{ family: "Inter", source: "google", weights: [400] }] },
        fonts,
      },
      post,
    );
  }

  it("writes the look's preset, and its dark palette under the dark theme", async () => {
    await answerDesignGallery(
      createStorefront(),
      {
        type: "sceneLook",
        id: "scene-1",
        preset: { color_primary_500: "#f00" },
        darkPreset: { color_primary_500: "#0f0" },
      },
      post,
    );

    const { css } = post.mock.calls[0][1];
    expect(css).toMatch(/:root:not\(\.dark\)\s*\{[^}]*--color-primary-500: #f00/);
    expect(css).toMatch(/html\.dark\s*\{[^}]*--color-primary-500: #0f0/);
  });

  it("puts the styles' and the own design's fonts in the look's CSS, Google's only", async () => {
    await askLook([LORA, `${LORA}\\`, "https://fonts.test/other.css"]);

    const { id, css } = post.mock.calls[0][1];
    expect(id).toBe("scene-1");
    expect(css).toContain('font-family: "Inter:wght@400"');
    expect(css).toContain('font-family: "Lora"');
    expect(css).not.toContain("@import");
    expect(fetchMock.mock.calls.map(([url]) => url).filter((url) => !url.endsWith(".svg"))).toEqual([LORA, INTER]);
  });

  it("imports a font stylesheet it cannot read, before every rule", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    await askLook();

    expect(post.mock.calls[0][1].css).toMatch(/^@import url\("https:\/\/fonts\.googleapis\.com\/css2\?family=Inter/);
  });

  it("draws the card of the kit's own parts, so its button is placed under the image, title and price", async () => {
    await answerDesignGallery(createStorefront(), { type: "sceneKit" }, post);

    const scene = new DOMParser().parseFromString(post.mock.calls[0][1].html, "text/html").body;
    const find = (id: string) => scene.querySelector(`[data-test-id="design-scene-${id}"]`);
    const content = find("title")?.parentElement;
    const parts = ["title", "price", "button"].map((id) =>
      [...(content?.children ?? [])].findIndex((child) => child.contains(find(id))),
    );

    expect(find("card")?.contains(find("image"))).toBe(true);
    expect(content?.contains(find("image"))).toBe(false);
    expect(find("image")?.querySelector("img")).not.toBeNull();
    // The card's own first child grows to push the button down.
    expect(parts).toEqual([1, 2, 3]);
    expect(find("logo")?.querySelector("img")?.getAttribute("src")).toMatch(/^http.*\/logo\.svg$/);
    expect(find("widget")).not.toBeNull();
  });

  it("sends a bundled design's CSS apart from the storefront's, without the look shown here", async () => {
    const sheets = [
      { css: ".storefront { color: red; }" },
      { css: ".theme-look { color: red; }", id: "vc-theme-variables" },
      { css: 'html[data-design="soft"] .design-chunk { color: red; }' },
    ].map(({ css, id = "" }) => Object.assign(document.createElement("style"), { textContent: css, id }));
    document.head.append(...sheets);

    await answerDesignGallery(createStorefront(), { type: "sceneKit" }, post);
    sheets.forEach((sheet) => sheet.remove());

    const { css, designs } = post.mock.calls[0][1];
    expect(designs.classic).toBe("");
    expect(designs.soft).toContain('html[data-design="soft"] .soft-rule');
    expect(css).toContain(".storefront");
    expect(css).not.toContain(".theme-look");
    expect(css).not.toContain(".design-chunk");
  });

  it("sends the scene's markup without scripts and event attributes", async () => {
    const app = createStorefront();
    app.component("VcWidget", () => h("div", { id: "widget", "^onclick": "run()" }, [h("script", "run()")]));

    await answerDesignGallery(app, { type: "sceneKit" }, post);

    const { html } = post.mock.calls[0][1];
    expect(html).toContain('id="widget"');
    expect(html).not.toContain("onclick");
    expect(html).not.toContain("<script");
  });

  it("embeds the font files Cloudflare serves from the storefront's own address, without CORS headers", async () => {
    const style = document.createElement("style");
    style.textContent =
      "@font-face {font-family:'Lato';font-style:normal;font-weight:400;src:url(/cf-fonts/s/lato/5.2.7/latin/400/normal.woff2);unicode-range:U+0000-00FF,U+0131;font-display:swap;}";
    document.head.append(style);
    fetchMock.mockImplementation(() =>
      Promise.resolve({
        ok: true,
        text: () => Promise.resolve(""),
        blob: () => Promise.resolve(new Blob(["font"], { type: "font/woff2" })),
      } as Response),
    );

    await answerDesignGallery(createStorefront(), { type: "sceneKit" }, post);
    style.remove();

    const { css } = post.mock.calls[0][1];
    expect(css).toMatch(/font-family: ?"?'?Lato/);
    expect(css).toContain("data:font/woff2;base64,Zm9udA==");
    expect(css).not.toContain("/cf-fonts/");
    expect(fetchMock.mock.calls.map(([url]) => url)).toContain(
      new URL("/cf-fonts/s/lato/5.2.7/latin/400/normal.woff2", document.baseURI).href,
    );
  });
});
