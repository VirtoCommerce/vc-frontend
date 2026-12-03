import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import plugin from "./builder-preview.plugin";
import type { App } from "vue";
import type { Router } from "vue-router";

const state = vi.hoisted(() => ({
  isEnabled: false,
  isProtocolRequested: false,
  schemas: { sections: { banner: { type: "banner", name: "Background" } } },
  catalog: { sections: {}, protocol: 2 },
  catalogSchemas: [] as unknown[],
}));

vi.mock("@/core/api/common", () => ({ useGlobalInterceptors: () => ({ onRequest: { value: [] } }) }));
vi.mock("@/core/composables/useLanguages", () => ({
  useLanguages: () => ({ normalizeToSupportedCulture: () => undefined }),
}));
vi.mock("@/core/globals", () => ({ globals: {}, setGlobals: vi.fn() }));
vi.mock("@/core/theme-snapshot/enabled", () => ({ isSiteBuilderEnabled: () => state.isEnabled }));
vi.mock("@/shared/static-content", () => ({ useStaticPage: () => ({ staticPagePreview: { value: undefined } }) }));
vi.mock("@/shared/static-content/components", () => ({ templateBlocks: {} }));
vi.mock("./components/preview-page.vue", () => ({ default: {} }));
vi.mock("./components/scroll-to-element.vue", () => ({ default: {} }));
vi.mock("@/pages/static-page.vue", () => ({ default: {} }));
vi.mock("./preview-v2", () => ({
  buildPreviewCatalog: (schemas: unknown) => {
    state.catalogSchemas.push(schemas);
    return state.catalog;
  },
  createPreviewV2: vi.fn(),
}));
vi.mock("./register-components", () => ({ getRegisteredComponents: async () => state.schemas }));
vi.mock("./shared-component-overlay", () => ({
  SHARED_COMPONENT_END_ANCHOR_ID: "preview-end",
  normalizeSharedComponentBoundaries: (value: unknown) => value ?? [],
  SharedComponentOverlay: class {},
}));
vi.mock("@/core/theme-snapshot/designer-frame", () => ({
  getBuilderOrigin: () => "https://builder.example",
  isPreviewV2Frame: () => state.isEnabled && state.isProtocolRequested,
}));
vi.mock("./utils", () => ({ guardPreviewNavigation: vi.fn(), installPageInputGuard: vi.fn() }));

describe("the preview's loaded message", () => {
  const router = {
    getRoutes: () => [{ name: "Matcher" }],
    removeRoute: vi.fn(),
    addRoute: vi.fn(),
    beforeEach: vi.fn(),
    push: vi.fn(),
  } as unknown as Router;

  beforeEach(() => {
    vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    { isEnabled: true, isProtocolRequested: true, expected: "catalog" as const },
    { isEnabled: true, isProtocolRequested: false, expected: "schemas" as const },
    { isEnabled: false, isProtocolRequested: true, expected: "schemas" as const },
  ])(
    "sends the $expected with the flag $isEnabled and the protocol requested $isProtocolRequested",
    async ({ isEnabled, isProtocolRequested, expected }) => {
      state.isEnabled = isEnabled;
      state.isProtocolRequested = isProtocolRequested;

      await plugin.install({} as App, { router });

      expect(window.postMessage).toHaveBeenCalledWith(
        { source: "preview", type: "loaded", data: expected === "catalog" ? state.catalog : state.schemas },
        "https://builder.example",
      );
    },
  );

  it("names the built-in schemas' texts per language for Site Builder only, as the Angular designer takes plain texts", async () => {
    state.isEnabled = true;
    state.isProtocolRequested = true;
    await plugin.install({} as App, { router });

    const { name } = (state.catalogSchemas.at(-1) as { sections: Record<string, { name: unknown }> }).sections.banner;
    expect(name).toMatchObject({ "en-US": "Background", "de-DE": "Hintergrund" });
    expect(state.schemas.sections.banner.name).toBe("Background");
  });
});
