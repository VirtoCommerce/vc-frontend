import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import MegaMenu from "./mega-menu.vue";

vi.mock("vue-router", () => ({ useRoute: () => ({}) }));
vi.mock("@/core/composables", () => ({
  useNavigations: () => ({
    catalogMenuItems: ref([]),
    fetchPinnedLinks: vi.fn(),
    pinnedLinks: ref([]),
    markLinkTree: () => undefined,
  }),
}));
vi.mock("@/core/utilities", () => ({ categoryToExtendedMenuLink: () => undefined }));
vi.mock("@/shared/catalog", () => ({
  useCategory: () => ({ category: ref(), fetchCategory: vi.fn(), loading: ref(false) }),
}));
vi.mock("./subcategories.vue", () => ({ default: { render: () => null } }));

enableAutoUnmount(afterEach);

describe("MegaMenu", () => {
  it.each([true, false])("takes the stuck modifier from the header (stuck: %s)", (stuck) => {
    const wrapper = mount(MegaMenu, {
      props: { stuck },
      global: { stubs: { VcPopover: true }, mocks: { $t: (key: string) => key } },
    });

    expect(wrapper.classes().includes("mega-menu--stuck")).toBe(stuck);
  });
});
