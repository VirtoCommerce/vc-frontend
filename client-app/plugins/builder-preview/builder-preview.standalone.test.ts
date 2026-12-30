import { afterEach, expect, it, vi } from "vitest";
import plugin from "./builder-preview.plugin";
import type { App } from "vue";
import type { Router } from "vue-router";

vi.mock("@/core/composables/useWhiteLabeling", () => ({ useWhiteLabeling: () => ({}) }));
vi.mock("@/core/composables/useLanguages", () => ({ useLanguages: () => ({}) }));
vi.mock("@/core/theme-snapshot/enabled", () => ({ isSiteBuilderEnabled: () => false }));
vi.mock("@/core/theme-snapshot/designer-frame", () => ({
  getBuilderOrigin: () => undefined,
  isPreviewV2Frame: () => false,
}));
vi.mock("@/shared/static-content", () => ({ useStaticPage: () => ({ staticPagePreview: {} }) }));
vi.mock("@/shared/static-content/components", () => ({ templateBlocks: {} }));
vi.mock("./components/preview-page.vue", () => ({ default: {} }));
vi.mock("./components/scroll-to-element.vue", () => ({ default: {} }));
vi.mock("@/pages/static-page.vue", () => ({ default: {} }));
vi.mock("./preview-v2", () => ({ buildPreviewCatalog: vi.fn(), createPreviewV2: vi.fn() }));
vi.mock("./register-components", () => ({ getRegisteredComponents: vi.fn() }));

afterEach(() => window.history.replaceState(null, "", "/"));

it.each([
  [
    "/designer-preview?pageId=page-1&cultureName=fr-FR&themePreview=a%2Bb&colorScheme=dark&other=1",
    "/designer-preview?pageId=page-1&cultureName=fr-FR&themePreview=a%2Bb&colorScheme=dark",
  ],
  ["/designer-preview?pageId=page-1", "/designer-preview?pageId=page-1"],
])("a preview tab opened at %s keeps its page, language and look for a reload", async (address, expected) => {
  window.history.replaceState(null, "", address);
  const push = vi.fn();
  const router = {
    getRoutes: () => [{ name: "Matcher" }],
    removeRoute: vi.fn(),
    addRoute: vi.fn(),
    beforeEach: vi.fn(),
    push,
  };

  await plugin.install({} as App, { router: router as unknown as Router });

  expect(push.mock.calls).toEqual([[expected]]);
});
