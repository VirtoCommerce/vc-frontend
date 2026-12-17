import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import MobileHeader from "./mobile-header.vue";

const { headerTop, headerHeight, searchBarVisible, Empty } = await vi.hoisted(async () => {
  const vue = await import("vue");
  return {
    headerTop: vue.ref(0),
    headerHeight: vue.ref(0),
    searchBarVisible: vue.ref(false),
    Empty: (name: string) => ({ default: vue.defineComponent({ name, setup: () => () => null }) }),
  };
});

vi.mock("@vueuse/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@vueuse/core")>()),
  useElementBounding: () => ({ top: headerTop, height: headerHeight }),
}));

vi.mock("@/shared/layout/composables/useHeaderLogo", () => ({
  useHeaderLogo: () => ({ headerLogoUrl: ref("/logo.svg") }),
}));
vi.mock("@/shared/layout/composables/useThemeChrome", () => ({
  useThemeChrome: () => ({ logoWidth: ref(), logoStyle: ref(), siteHeader: ref() }),
}));
vi.mock("@/shared/static-content/sections", () => ({ getPreviewSectionAttrs: () => ({}) }));
vi.mock("../../announcement-bar/announcement-bar.vue", () => Empty("AnnouncementBar"));

vi.mock("@/core/composables/useModuleSettings", () => ({
  useModuleSettings: () => ({ getSettingValue: () => undefined }),
}));

vi.mock("@/shared/cart", () => ({ useShortCart: () => ({ cart: ref() }) }));

vi.mock("@/shared/layout", () => ({ useNestedMobileHeader: () => ({ customSlots: {}, isAnimated: ref(false) }) }));

vi.mock("@/shared/layout/composables/useHeaderCountLabel", () => ({
  useHeaderCountLabel: () => ({ getCountLabel: (label: string) => label }),
}));

vi.mock("@/shared/layout/composables/useSearchBar", () => ({
  useSearchBar: () => ({ searchBarVisible, toggleSearchBar: vi.fn() }),
}));

vi.mock("@/shared/ship-to-location", () => ({ ShipToSelector: Empty("ShipToSelector").default }));
// Renders a root, so the classes the header binds on the menu land on an element.
vi.mock("./mobile-menu/mobile-menu.vue", async () => {
  const { defineComponent, h } = await import("vue");
  return {
    default: defineComponent({
      name: "MobileMenu",
      emits: { close: () => true },
      setup: () => () => h("nav", { "data-test-id": "mobile-menu" }),
    }),
  };
});
vi.mock("./mobile-search-bar.vue", () => Empty("MobileSearchBar"));
vi.mock("@/shared/layout/components/header-badge/header-badge.vue", () => Empty("HeaderBadge"));

const createWrapper = (options: { attachTo?: HTMLElement } = {}) =>
  mount(MobileHeader, {
    ...options,
    global: {
      stubs: { VcIcon: true, VcImage: true, ExtensionPointList: true, "router-link": true },
      mocks: { $t: (key: string) => key, $context: { settings: {}, storeName: "Store" } },
    },
  });

const appHeaderHeight = () => document.documentElement.style.getPropertyValue("--vc-app-header-height");

enableAutoUnmount(afterEach);

describe("MobileHeader", () => {
  afterEach(() => {
    headerTop.value = 0;
    headerHeight.value = 0;
    searchBarVisible.value = false;
    document.documentElement.style.removeProperty("--vc-app-header-height");
  });

  it("publishes the sticky header's height as --vc-app-header-height and keeps it current", async () => {
    createWrapper();

    headerHeight.value = 90;
    await nextTick();

    expect(appHeaderHeight()).toBe("90px");

    headerHeight.value = 146;
    await nextTick();

    expect(appHeaderHeight()).toBe("146px");
  });

  it.each([
    ["at the window's top edge", 0, 90, true],
    ["within the sub-pixel tolerance", 0.5, 90, true],
    ["just past the tolerance", 0.6, 90, false],
    ["below it", 80, 90, false],
    ["with no box", 0, 0, false],
  ])("%s (top %spx, height %spx): stuck: %s", async (_, top, height, isStuck) => {
    const wrapper = createWrapper();

    headerTop.value = top;
    headerHeight.value = height;
    await nextTick();

    expect(wrapper.get('[data-test-id="mobile-header"]').classes().includes("mobile-header--stuck")).toBe(isStuck);
  });

  it("marks the plate while the search panel is open", async () => {
    const wrapper = createWrapper();
    const header = wrapper.get('[data-test-id="mobile-header"]');

    expect(header.classes()).not.toContain("mobile-header--search-visible");

    searchBarVisible.value = true;
    await nextTick();

    expect(header.classes()).toContain("mobile-header--search-visible");
  });

  it("opens the menu from the menu button and marks it visible", async () => {
    const wrapper = createWrapper();

    expect(wrapper.find('[data-test-id="mobile-menu"]').exists()).toBe(false);

    await wrapper.get('[data-test-id="mobile-menu-button"]').trigger("click");

    expect(wrapper.get('[data-test-id="mobile-menu"]').classes()).toContain("is-visible");
  });

  it("gives the focus back to the menu button when the menu closes", async () => {
    const wrapper = createWrapper({ attachTo: document.body });
    const button = wrapper.get('[data-test-id="mobile-menu-button"]');

    await button.trigger("click");
    (document.activeElement as HTMLElement | null)?.blur();

    wrapper.findComponent({ name: "MobileMenu" }).vm.$emit("close");
    await nextTick();
    await nextTick();

    expect(document.activeElement).toBe(button.element);
  });
});
