import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, nextTick, reactive, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import menu from "@/config/menu.json";
import BottomHeader from "./bottom-header.vue";
import type { ExtendedMenuLinkType } from "@/core/types";
import ExtensionPoint from "@/shared/common/components/extension-point.vue";
import LinkDefault from "@/shared/layout/components/header/_internal/link-components/link-default.vue";

type EntryType = { use?: () => Record<string, unknown> };

type HoistedType = {
  entries: Record<string, Record<string, EntryType>>;
  menuItems: { value: ExtendedMenuLinkType[] };
  catalogMenuItems: { value: ExtendedMenuLinkType[] };
  iconsMenuLinks: { value: ExtendedMenuLinkType[] | undefined };
  hasPreferences: { value: boolean };
  isAuthenticated: { value: boolean };
};

const h = vi.hoisted((): HoistedType => ({
  entries: {},
  menuItems: { value: [] },
  catalogMenuItems: { value: [] },
  iconsMenuLinks: { value: undefined },
  hasPreferences: { value: true },
  isAuthenticated: { value: true },
}));

const BUILT_IN_CART: ExtendedMenuLinkType = {
  id: "cart",
  route: { name: "Cart" },
  title: "Cart",
  icon: "cart-2",
  dataTestId: "desktop-main-menu-cart-link",
};

const MY_LIST: ExtendedMenuLinkType = { id: "my-list", title: "My list", route: { name: "MyList" } };
const NOTIFICATIONS: ExtendedMenuLinkType = { id: "push-messages", title: "Notifications", icon: "notification-v2" };
const ORGANIZATIONS: ExtendedMenuLinkType = { id: "organizations", title: "Organizations", icon: "case" };

const PREFERENCES: ExtendedMenuLinkType = {
  id: "preferences",
  title: "Preferences",
  dataTestId: "test-preferences-item",
};

const ACCOUNT: ExtendedMenuLinkType = { id: "account", title: "Account menu", dataTestId: "test-account-item" };

vi.mock("@/shared/common/composables/extensionRegistry/useExtensionRegistry", () => ({
  useExtensionRegistry: () => ({
    getComponent: () => null,
    getContribution: (category: string, name: string) => h.entries[category]?.[name]?.use,
    getProps: () => undefined,
    isRegistered: () => false,
    passesCondition: () => true,
  }),
}));

vi.mock("@/core/composables", () => {
  // Reactive, so a test can take the items from a mounted header; a ref, as the template reads them unwrapped.
  h.catalogMenuItems = reactive(h.catalogMenuItems);
  return {
    useNavigations: () => ({
      catalogMenuItems: computed(() => h.catalogMenuItems.value),
      desktopMainMenuItems: h.menuItems,
    }),
  };
});
vi.mock("@/shared/account/composables/useUser", () => ({
  useUser: () => ({ isAuthenticated: h.isAuthenticated, organization: ref(), isMultiOrganization: ref(true) }),
}));
vi.mock("@/shared/layout/components/app-logo/app-logo.vue", async () => {
  const vue = await import("vue");
  return {
    default: vue.defineComponent({ name: "AppLogo", setup: () => () => vue.h("span", { class: "app-logo" }) }),
  };
});
vi.mock("@/shared/layout/composables/useThemeChrome", () => ({
  useThemeChrome: () => ({ logoWidth: ref(), logoStyle: ref(), iconsMenuLinks: h.iconsMenuLinks, siteHeader: ref() }),
}));
vi.mock("@/shared/static-content/sections", () => ({ getPreviewSectionAttrs: () => ({}) }));

vi.mock("@/shared/layout/composables/usePreferencesMenu", () => ({
  usePreferencesMenu: () => ({ hasPreferences: h.hasPreferences }),
}));

vi.mock("./search-bar/search-bar.vue", () => ({ default: { name: "SearchBar", render: () => null } }));
vi.mock("./catalog-menu.vue", () => ({ default: { name: "CatalogMenu", render: () => null } }));

// A link with a count names itself through useI18n (useHeaderCountLabel), which needs no installed plugin here.
vi.mock("vue-i18n", () => ({
  useI18n: () => ({
    t: (key: string, params?: { title: string; count: string }) => (params ? `${params.title}: ${params.count}` : key),
    n: (value: number) => String(value),
  }),
}));

enableAutoUnmount(afterEach);

const VcBadgeStub = { name: "VcBadge", template: "<span><slot /></span>" };

type MountPropsType = {
  stuck?: boolean;
  isMenuShown?: boolean;
  catalogMenuVisible?: boolean;
  "onUpdate:catalogMenuVisible"?: (value: boolean) => void;
};

function mountHeader(props: MountPropsType = {}) {
  const page = { render: () => null };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: page },
      { path: "/catalog", name: "Catalog", component: page },
      { path: "/my-list", name: "MyList", component: page },
      { path: "/cart", name: "Cart", component: page },
      { path: "/:pathMatch(.*)*", component: page },
    ],
  });

  return mount(BottomHeader, {
    props,
    global: {
      plugins: [router],
      components: { ExtensionPoint },
      stubs: { VcBadge: VcBadgeStub, VcIcon: true, VcImage: true },
      mocks: {
        $t: (key: string) => key,
        $n: (value: number) => String(value),
        $context: { settings: {}, storeName: "Store" },
      },
    },
  });
}

describe("BottomHeader", () => {
  beforeEach(() => {
    h.menuItems.value = [MY_LIST];
    h.iconsMenuLinks.value = undefined;
    h.hasPreferences.value = true;
    h.isAuthenticated.value = true;
  });

  it("shows the count a headerMenu entry contributes as a badge on the host's link", () => {
    h.entries = { headerMenu: { "my-list": { use: () => ({ count: 4 }) } } };

    const wrapper = mountHeader();

    expect(wrapper.getComponent(VcBadgeStub).text()).toBe("4");
    // The badge is hidden from assistive technology, so the count also goes into the link's name.
    expect(wrapper.get('a[aria-label="My list: 4"]').text()).toContain("My list");
  });

  it("repaints the badge when the contributed count changes", async () => {
    const count = ref(0);
    h.entries = { headerMenu: { "my-list": { use: () => ({ count: computed(() => count.value) }) } } };

    const wrapper = mountHeader();
    expect(wrapper.findComponent(VcBadgeStub).exists()).toBe(false);

    count.value = 2;
    await nextTick();

    expect(wrapper.getComponent(VcBadgeStub).text()).toBe("2");
  });

  it("draws the link without a badge when nothing is contributed", () => {
    h.entries = {};

    const wrapper = mountHeader();

    expect(wrapper.text()).toContain("My list");
    expect(wrapper.findComponent(VcBadgeStub).exists()).toBe(false);
  });

  it.each([
    ["lists", true],
    ["leaves out", false],
  ])("%s the preferences item as the store offers a choice or not", (_, hasPreferences) => {
    h.entries = {};
    h.menuItems.value = [MY_LIST, PREFERENCES];
    h.hasPreferences.value = hasPreferences;

    const wrapper = mountHeader();

    // Once at most: without a theme menu the preferences item is among the built-in links already.
    expect(wrapper.findAll('[data-test-id="test-preferences-item"]')).toHaveLength(hasPreferences ? 1 : 0);
    expect(wrapper.text()).toContain("My list");
  });

  it.each([
    ["a signed-in user", true],
    ["a guest", false],
  ])("lists the account item for %s", (_, isAuthenticated) => {
    h.entries = {};
    h.menuItems.value = [MY_LIST, ACCOUNT];
    h.isAuthenticated.value = isAuthenticated;

    const wrapper = mountHeader();

    expect(wrapper.findAll('[data-test-id="test-account-item"]')).toHaveLength(1);
    expect(wrapper.findAll("li")).toHaveLength(2);
  });

  it.each([true, false])("takes the stuck modifier from the header (stuck: %s)", (stuck) => {
    h.entries = {};

    expect(mountHeader({ stuck }).classes().includes("bottom-header--stuck")).toBe(stuck);
  });

  it("sizes the store logo in the home link with its logo class", () => {
    h.entries = {};

    const logo = mountHeader().get(".bottom-header__logo-link .app-logo");

    expect(logo.classes()).toContain("bottom-header__logo");
    expect(logo.classes()).not.toContain("bottom-header__logo--sized");
  });
});

describe("BottomHeader catalog", () => {
  beforeEach(() => {
    h.entries = {};
    h.menuItems.value = [];
    h.catalogMenuItems.value = [{ id: "tools", title: "Tools", route: "/tools" }];
  });

  afterEach(() => {
    h.catalogMenuItems.value = [];
    vi.restoreAllMocks();
  });

  // The row measures apart from every other element, so a test tells which one was measured.
  function stubBoxes() {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function getBox(this: HTMLElement) {
      const isRow = this.classList.contains("bottom-header__row");
      return (isRow ? { height: 88, bottom: 120 } : { height: 500, bottom: 700 }) as DOMRect;
    });
  }

  it("gives the open catalog the row's height, for a design that paints it over the row", async () => {
    stubBoxes();

    const wrapper = mountHeader({ isMenuShown: true, catalogMenuVisible: true });
    // The row is measured once mounted.
    await nextTick();

    const dropdown = wrapper.get<HTMLElement>(".bottom-header__dropdown").element;
    expect(dropdown.style.getPropertyValue("--bottom-header-height")).toBe("88px");
  });

  it("fits the catalog's scroll box, not its dropdown, into the window below the row", async () => {
    stubBoxes();

    const wrapper = mountHeader({ isMenuShown: true, catalogMenuVisible: true });
    await nextTick();

    const scroller = wrapper.get<HTMLElement>(".bottom-header__catalog-scroller").element;
    const dropdown = wrapper.get<HTMLElement>(".bottom-header__dropdown").element;
    // jsdom reorders the calc(): the row's bottom is what counts.
    expect(scroller.style.maxHeight).toContain("100vh");
    expect(scroller.style.maxHeight).toContain("-120px");
    expect(dropdown.style.maxHeight).toBe("");
  });

  it("tells the header that the catalog is open", async () => {
    const wrapper = mountHeader({ isMenuShown: true });

    await wrapper.get(".bottom-header__catalog").trigger("click");

    expect(wrapper.emitted("update:catalogMenuVisible")).toEqual([[true]]);
  });

  it("tells the header that the catalog is closed when it goes away with the catalog open", async () => {
    // The header's listener, not wrapper.emitted(): the wrapper no longer reports events once unmounted.
    const onUpdate = vi.fn();
    const wrapper = mountHeader({ isMenuShown: true, "onUpdate:catalogMenuVisible": onUpdate });
    await wrapper.get(".bottom-header__catalog").trigger("click");

    wrapper.unmount();

    expect(onUpdate.mock.calls).toEqual([[true], [false]]);
  });

  it.each<[string, (wrapper: ReturnType<typeof mountHeader>) => Promise<void>]>([
    ["the catalog menu is turned off", (wrapper) => wrapper.setProps({ isMenuShown: false })],
    [
      "the catalog has no items left",
      async () => {
        h.catalogMenuItems.value = [];
        await nextTick();
      },
    ],
  ])("tells the header that the catalog is closed when %s with the catalog open", async (_, removeDropdown) => {
    const onUpdate = vi.fn();
    const wrapper = mountHeader({
      isMenuShown: true,
      catalogMenuVisible: true,
      "onUpdate:catalogMenuVisible": onUpdate,
    });

    await removeDropdown(wrapper);

    expect(onUpdate.mock.calls).toEqual([[false]]);
  });
});

describe("BottomHeader icons menu", () => {
  beforeEach(() => {
    h.entries = {};
    h.menuItems.value = [BUILT_IN_CART];
    h.iconsMenuLinks.value = undefined;
    h.hasPreferences.value = true;
    h.isAuthenticated.value = true;
  });

  function shownItems(): ExtendedMenuLinkType[] {
    return mountHeader()
      .findAllComponents(LinkDefault)
      .map((link) => link.props("item") as ExtendedMenuLinkType);
  }

  it("shows the built-in links without a theme menu", () => {
    expect(shownItems()).toEqual([BUILT_IN_CART]);
  });

  it("shows the theme link's title on a link to a built-in page, with that page's icon and count", () => {
    h.iconsMenuLinks.value = [{ title: "Basket", route: "/cart" }];

    expect(shownItems()).toEqual([{ ...BUILT_IN_CART, title: "Basket" }]);
  });

  it("keeps the built-in items without a route, such as the organization switcher, in their places", () => {
    h.menuItems.value = [NOTIFICATIONS, BUILT_IN_CART, ORGANIZATIONS];
    h.iconsMenuLinks.value = [{ title: "Help", route: "/help" }];

    expect(shownItems()).toEqual([NOTIFICATIONS, { id: "/help", title: "Help", route: "/help" }, ORGANIZATIONS]);
  });

  it("shows a theme link to another page as the theme has it", () => {
    h.iconsMenuLinks.value = [{ title: "Help", route: "/help" }];

    expect(shownItems()).toEqual([{ id: "/help", title: "Help", route: "/help" }]);
  });

  it("keeps the preferences menu after the theme's links", () => {
    h.menuItems.value = [BUILT_IN_CART, PREFERENCES];
    h.iconsMenuLinks.value = [{ title: "Basket", route: "/cart" }];

    expect(shownItems()).toEqual([{ ...BUILT_IN_CART, title: "Basket" }, PREFERENCES]);
  });

  it("leaves the preferences menu out of the theme's links when the store offers no choice", () => {
    h.menuItems.value = [BUILT_IN_CART, PREFERENCES];
    h.iconsMenuLinks.value = [{ title: "Basket", route: "/cart" }];
    h.hasPreferences.value = false;

    expect(shownItems()).toEqual([{ ...BUILT_IN_CART, title: "Basket" }]);
  });

  it("ends the shipped menu with the preferences, the account and the organizations menus", () => {
    const ids = [...menu.header.desktop.main]
      .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0))
      .map((item) => item.id);

    expect(ids.slice(-3)).toEqual(["preferences", "account", "organizations"]);
  });

  it("keeps the preferences, the account and the organizations menus after the theme's links", () => {
    h.menuItems.value = [BUILT_IN_CART, PREFERENCES, ACCOUNT, ORGANIZATIONS];
    h.iconsMenuLinks.value = [{ title: "Help", route: "/help" }];

    expect(shownItems()).toEqual([{ id: "/help", title: "Help", route: "/help" }, PREFERENCES, ACCOUNT, ORGANIZATIONS]);
  });
});
