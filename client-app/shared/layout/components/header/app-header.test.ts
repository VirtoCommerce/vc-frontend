import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, KeepAlive, nextTick, ref } from "vue";
import AppHeader from "./app-header.vue";

vi.mock("@vueuse/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@vueuse/core")>();
  return { ...actual, useBreakpoints: () => ({ smaller: () => ref(false) }) };
});

vi.mock("@/core/composables", () => ({
  useNavigations: () => ({ isCatalogMenuShown: ref(true) }),
  useWhiteLabeling: () => ({ logoUrl: ref("") }),
  useThemeContext: () => ({
    themeContext: ref({
      settings: { desktop_menu_mode: "horizontal" },
      storeSettings: { anonymousUsersAllowed: true },
    }),
  }),
}));
vi.mock("@/shared/account", () => ({ useUser: () => ({ isAuthenticated: ref(true) }) }));

vi.mock("../announcement-bar/announcement-bar.vue", () => ({ default: { render: () => null } }));
vi.mock("../print/created.vue", () => ({ default: { render: () => null } }));
vi.mock("./_internal/mobile-header.vue", () => ({ default: { render: () => null } }));
vi.mock("./_internal/top-header.vue", () => ({ default: { render: () => null } }));
vi.mock("./_internal/bottom-header.vue", () => ({
  default: {
    name: "BottomHeader",
    props: ["isMenuShown", "stuck", "catalogMenuVisible"],
    emits: ["update:catalogMenuVisible"],
    render: () => null,
  },
}));
vi.mock("./_internal/mega-menu.vue", () => ({ default: { name: "MegaMenu", props: ["stuck"], render: () => null } }));

enableAutoUnmount(afterEach);

const STUCK = "app-header__sticky--stuck";
const CATALOG_MENU_VISIBLE = "app-header__sticky--catalog-menu-visible";

/** A node out of the document has no box, as in a browser. */
const stickyRect = { top: 0, height: 88 };

function rectOf(element: HTMLElement): DOMRect {
  const isSticky = element.classList.contains("app-header__sticky") && element.isConnected;
  const { top, height } = isSticky ? stickyRect : { top: 0, height: 0 };

  return { x: 0, y: top, top, left: 0, right: 0, bottom: top + height, width: 0, height, toJSON: () => ({}) };
}

const mountOptions = {
  global: { stubs: { VcImage: true }, mocks: { $t: (key: string) => key, $context: { storeName: "Store" } } },
  attachTo: document.body,
};

describe("AppHeader stuck state", () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return rectOf(this);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ["at the window's top edge", 0, true],
    ["within the sub-pixel tolerance", 0.5, true],
    ["just past the tolerance", 0.6, false],
    ["below it", 80, false],
  ])("%s (top %spx): the sticky part and both rows are stuck: %s", async (_, top, isStuck) => {
    stickyRect.top = top;

    const wrapper = mount(AppHeader, mountOptions);
    await nextTick();

    const classes = wrapper.get(".app-header__sticky").classes();

    expect(classes.includes(STUCK)).toBe(isStuck);
    expect(classes).toContain("app-header__sticky--with-mega-menu");
    expect(wrapper.getComponent({ name: "BottomHeader" }).props("stuck")).toBe(isStuck);
    expect(wrapper.getComponent({ name: "MegaMenu" }).props("stuck")).toBe(isStuck);
  });

  it("comes back unfolded after KeepAlive kept it out of the page while the window scrolled", async () => {
    stickyRect.top = 80;

    const isHeaderShown = ref(true);
    const OtherPage = defineComponent({ render: () => null });
    const Layout = defineComponent({
      render: () => h(KeepAlive, null, { default: () => h(isHeaderShown.value ? AppHeader : OtherPage) }),
    });
    const wrapper = mount(Layout, mountOptions);
    await nextTick();

    isHeaderShown.value = false;
    await nextTick();
    // Out of the page the header has no box, and its geometry is still measured on scroll.
    window.dispatchEvent(new Event("scroll"));
    await nextTick();

    isHeaderShown.value = true;
    await nextTick();

    expect(wrapper.get(".app-header__sticky").classes()).not.toContain(STUCK);
  });
});

describe("AppHeader catalog", () => {
  it("starts with the catalog closed", () => {
    const wrapper = mount(AppHeader, mountOptions);

    expect(wrapper.get(".app-header__sticky").classes()).not.toContain(CATALOG_MENU_VISIBLE);
    expect(wrapper.getComponent({ name: "BottomHeader" }).props("catalogMenuVisible")).toBe(false);
  });

  it("shapes the plate around the catalog while the bottom header has it open", async () => {
    const wrapper = mount(AppHeader, mountOptions);
    const bottomHeader = wrapper.getComponent({ name: "BottomHeader" });

    bottomHeader.vm.$emit("update:catalogMenuVisible", true);
    await nextTick();

    expect(wrapper.get(".app-header__sticky").classes()).toContain(CATALOG_MENU_VISIBLE);
    expect(bottomHeader.props("catalogMenuVisible")).toBe(true);

    bottomHeader.vm.$emit("update:catalogMenuVisible", false);
    await nextTick();

    expect(wrapper.get(".app-header__sticky").classes()).not.toContain(CATALOG_MENU_VISIBLE);
  });
});
