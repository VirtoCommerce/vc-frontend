import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import plugin from "./builder-preview.plugin";
import type { App } from "vue";
import type { Router } from "vue-router";

const state = vi.hoisted(() => ({
  handleRender: vi.fn(() => new Promise<void>(() => undefined)),
  answerDesignGallery: vi.fn(async () => undefined),
}));

vi.mock("@/core/api/common", () => ({ useGlobalInterceptors: () => ({ onRequest: { value: [] } }) }));
vi.mock("@/core/composables/useLanguages", () => ({
  useLanguages: () => ({ normalizeToSupportedCulture: () => undefined }),
}));
vi.mock("@/core/globals", () => ({ globals: {}, setGlobals: vi.fn() }));
vi.mock("@/core/theme-snapshot/enabled", () => ({ isSiteBuilderEnabled: () => true }));
vi.mock("@/shared/static-content", () => ({ useStaticPage: () => ({ staticPagePreview: { value: undefined } }) }));
vi.mock("@/shared/static-content/components", () => ({ templateBlocks: {} }));
vi.mock("./components/preview-page.vue", () => ({ default: {} }));
vi.mock("./components/scroll-to-element.vue", () => ({ default: {} }));
vi.mock("@/pages/static-page.vue", () => ({ default: {} }));
vi.mock("./preview-v2", () => ({
  buildPreviewCatalog: () => ({}),
  createPreviewV2: () => ({ handleRender: state.handleRender, isPageInputAllowed: () => false }),
}));
vi.mock("./scene-kit", () => ({ answerDesignGallery: state.answerDesignGallery }));
vi.mock("./register-components", () => ({ getRegisteredComponents: async () => ({ sections: {} }) }));
vi.mock("./shared-component-overlay", () => ({
  SHARED_COMPONENT_END_ANCHOR_ID: "preview-end",
  normalizeSharedComponentBoundaries: (value: unknown) => value ?? [],
  SharedComponentOverlay: class {},
}));
vi.mock("@/core/theme-snapshot/designer-frame", () => ({
  getBuilderOrigin: () => "https://builder.example",
  isPreviewV2Frame: () => false,
}));
vi.mock("./utils", () => ({ guardPreviewNavigation: vi.fn(), installPageInputGuard: vi.fn() }));

const router = {
  getRoutes: () => [{ name: "Matcher" }],
  removeRoute: vi.fn(),
  addRoute: vi.fn(),
  beforeEach: vi.fn(),
  push: vi.fn(),
} as unknown as Router;

async function send(message: Record<string, unknown>): Promise<void> {
  window.dispatchEvent(
    new MessageEvent("message", {
      origin: "https://builder.example",
      source: window,
      data: { source: "builder", ...message },
    }),
  );
  await flushPromises();
}

describe("the design gallery's messages", () => {
  beforeEach(() => {
    vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("are answered while a render still runs", async () => {
    await plugin.install({} as App, { router });
    await send({ type: "connect", protocol: 2 });
    await send({ type: "render", document: { settings: {}, content: [] }, cultureName: "en-US" });
    expect(state.handleRender).toHaveBeenCalledOnce();

    await send({ type: "sceneKit" });
    await send({ type: "presets" });

    await vi.waitFor(() => expect(state.answerDesignGallery).toHaveBeenCalledTimes(2));
  });
});
