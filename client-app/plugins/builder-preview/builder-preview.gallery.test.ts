import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Logger } from "@/core/utilities";
import { isIgnoredChunkLoadFailure } from "@/core/utilities/optional-chunk";
import plugin from "./builder-preview.plugin";
import type { App } from "vue";
import type { Router } from "vue-router";

const state = vi.hoisted(() => ({
  handleRender: vi.fn(),
  applyLocale: vi.fn<() => Promise<void>>(),
  answerDesignGallery: vi.fn(async () => undefined),
}));

vi.mock("@/core/api/common", () => ({ useGlobalInterceptors: () => ({ onRequest: { value: [] } }) }));
vi.mock("@/core/composables/useLanguages", () => ({
  useLanguages: () => ({
    applyLocale: state.applyLocale,
    normalizeToSupportedCulture: (cultureName?: string) => cultureName,
  }),
}));
vi.mock("@/core/globals", () => ({ globals: { i18n: {} }, setGlobals: vi.fn() }));
vi.mock("@/core/theme-snapshot/enabled", () => ({ isSiteBuilderEnabled: () => true }));
vi.mock("@/shared/static-content", () => ({ useStaticPage: () => ({ staticPagePreview: { value: undefined } }) }));
vi.mock("@/shared/static-content/components", () => ({ templateBlocks: {} }));
vi.mock("./components/preview-page.vue", () => ({ default: {} }));
vi.mock("./components/scroll-to-element.vue", () => ({ default: {} }));
vi.mock("@/pages/static-page.vue", () => ({ default: {} }));
vi.mock("./preview-v2", () => ({
  buildPreviewCatalog: () => ({}),
  createPreviewV2: ({ applyLocale }: { applyLocale: (cultureName: string) => Promise<void> }) => ({
    // Like a page that never finishes loading.
    handleRender: async (message: { cultureName: string }) => {
      state.handleRender();
      await applyLocale(message.cultureName);
      await new Promise<void>(() => undefined);
    },
    isPageInputAllowed: () => false,
  }),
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

const RENDER = { type: "render", document: { settings: {}, content: [] }, cultureName: "fr-FR" };

describe("the design gallery's messages", () => {
  let listeners: EventListener[];

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    state.applyLocale.mockResolvedValue(undefined);
    vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
    const addEventListener = vi.spyOn(window, "addEventListener");
    await plugin.install({} as App, { router });
    listeners = addEventListener.mock.calls
      .filter(([type]) => type === "message")
      .map(([, listener]) => listener as EventListener);
  });

  afterEach(() => {
    listeners.forEach((listener) => window.removeEventListener("message", listener));
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  async function expectAnswers(count: number): Promise<void> {
    await vi.dynamicImportSettled();
    expect(state.answerDesignGallery).toHaveBeenCalledTimes(count);
  }

  it("wait for the first render's language, not for the render", async () => {
    let finishLocale = () => {};
    state.applyLocale.mockReturnValue(new Promise((resolve) => (finishLocale = resolve)));

    await send({ type: "connect", protocol: 2 });
    await send(RENDER);
    await send({ type: "sceneKit" });
    expect(state.handleRender).toHaveBeenCalledOnce();
    await expectAnswers(0);

    finishLocale();
    await flushPromises();
    await expectAnswers(1);

    await send({ type: "presets" });
    await expectAnswers(2);
  });

  it("are answered when the language fails to load", async () => {
    vi.spyOn(Logger, "error").mockImplementation(() => undefined);
    state.applyLocale.mockRejectedValue(new Error("offline"));

    await send({ type: "connect", protocol: 2 });
    await send(RENDER);
    await send({ type: "sceneKit" });

    await expectAnswers(1);
  });

  it("do not reload the preview when the answer's code fails to load", async () => {
    const error = new Error("Failed to fetch dynamically imported module");
    const logError = vi.spyOn(Logger, "error").mockImplementation(() => undefined);
    state.answerDesignGallery.mockRejectedValueOnce(error);

    await send({ type: "connect", protocol: 2 });
    await send(RENDER);
    await send({ type: "sceneKit" });
    await expectAnswers(1);
    await flushPromises();

    expect(logError).toHaveBeenCalledWith(expect.stringContaining("sceneKit"), error);
    expect(isIgnoredChunkLoadFailure(error)).toBe(true);
  });

  it.each([
    ["no render comes", []],
    ["the language never loads", [RENDER]],
  ])("are answered after a time when %s", async (_, messages) => {
    state.applyLocale.mockReturnValue(new Promise(() => undefined));

    await send({ type: "connect", protocol: 2 });
    for (const message of messages) {
      await send(message);
    }
    await send({ type: "sceneKit" });
    await expectAnswers(0);

    await vi.advanceTimersByTimeAsync(3000);
    await expectAnswers(1);
  });
});
