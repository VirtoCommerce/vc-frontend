import { enableAutoUnmount, shallowMount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { convertToExtendedMenuLink } from "@/core/utilities/menu";
import MobileMenu from "./mobile-menu.vue";
import type { MenuLinkType } from "@/core/api/graphql/types";
import type { ExtendedMenuLinkType } from "@/core/types";
import DefaultMenu from "@/shared/layout/components/header/_internal/mobile-menu/menus/default-menu.vue";
import VcImage from "@/ui-kit/components/atoms/image/vc-image.vue";

const state = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return { openedItem: ref<unknown>() };
});

const whiteLabeling = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return { logoUrl: ref<string>(), darkLogoUrl: ref<string>() };
});

vi.mock("vue-i18n", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useI18n: () => ({ t: (key: string) => key }),
}));
vi.mock("@/core/composables", () => ({
  useNavigations: () => ({ mobilePreSelectedMenuItem: state.openedItem }),
  useWhiteLabeling: () => whiteLabeling,
}));
vi.mock("@/core/composables/useLanguages", () => ({ useLanguages: () => ({ supportedLanguages: [] }) }));
vi.mock("@/shared/account", async () => {
  const { ref } = await import("vue");
  return {
    useUser: () => ({
      isAuthenticated: ref(false),
      organization: ref(),
      isCorporateMember: ref(false),
      isMultiOrganization: ref(false),
    }),
  };
});

enableAutoUnmount(afterEach);

beforeEach(() => {
  whiteLabeling.logoUrl.value = undefined;
  whiteLabeling.darkLogoUrl.value = undefined;
});

/** As the API returns a link list: the highest priority first. */
const toLinkList = (...titles: string[]): MenuLinkType[] =>
  titles.map((title, index) => ({ title, url: `/${title}`, priority: titles.length - index, childItems: [] }));

const mountMenu = (options: { attachTo?: HTMLElement } = {}) =>
  shallowMount(MobileMenu, {
    ...options,
    global: {
      mocks: { $t: (key: string) => key, $cfg: {}, $context: {} },
      stubs: { VcIcon: true, VcImage: true, RouterLink: true },
    },
  });

/** The element listeners attach once the refs are set, after the first render flush. */
async function mountSettled() {
  state.openedItem.value = undefined;

  const wrapper = mountMenu();
  await nextTick();

  return wrapper;
}

async function mountOpened(item: ExtendedMenuLinkType) {
  state.openedItem.value = item;

  const wrapper = mountMenu();

  // The preselected item opens once the menu is mounted.
  await nextTick();

  return wrapper.findComponent(DefaultMenu);
}

const getTitles = (menu: Awaited<ReturnType<typeof mountOpened>>) =>
  (menu.props("items") as ExtendedMenuLinkType[]).map(({ title }) => title);

describe("MobileMenu", () => {
  it("keeps the order of a link list, as the desktop menu does", async () => {
    const children = toLinkList("Caps", "Plugs", "Masking").map((link) => convertToExtendedMenuLink(link, true));

    expect(getTitles(await mountOpened({ id: "catalog", title: "Catalog", children }))).toEqual([
      "Caps",
      "Plugs",
      "Masking",
    ]);
  });

  it("keeps the order of a link's sub-links", async () => {
    const caps = { ...toLinkList("Caps")[0], childItems: toLinkList("Round", "Square", "Threaded") };
    const menu = await mountOpened({ id: "catalog", title: "Catalog", children: [convertToExtendedMenuLink(caps)] });

    menu.vm.$emit("selectItem", (menu.props("items") as ExtendedMenuLinkType[])[0]);
    await nextTick();

    expect(getTitles(menu)).toEqual(["Round", "Square", "Threaded"]);
  });

  it("names the back button of an opened submenu", async () => {
    state.openedItem.value = { id: "catalog", title: "Catalog", children: [] };

    const wrapper = mountMenu();
    await nextTick();

    expect(wrapper.get('[data-test-id="mobile-menu-back"]').attributes("aria-label")).toBe("common.buttons.back");
  });

  it("puts the storefront's own items with a lower priority first", async () => {
    const children = [
      { id: "b", title: "B", priority: 20 },
      { id: "a", title: "A", priority: 10 },
    ];

    expect(getTitles(await mountOpened({ id: "user", title: "Account", children }))).toEqual(["A", "B"]);
  });

  it("keeps the overlay for the pointer only and names the keyboard's close button", async () => {
    const wrapper = await mountSettled();
    const overlay = wrapper.get('[data-test-id="mobile-menu-overlay"]');

    expect(overlay.attributes("aria-hidden")).toBe("true");
    expect(overlay.attributes()).not.toHaveProperty("tabindex");
    expect(overlay.attributes()).not.toHaveProperty("role");
    expect(wrapper.get('[data-test-id="mobile-menu-close"]').attributes("aria-label")).toBe("common.buttons.close");

    await overlay.trigger("click");

    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("closes on a click on the overlay only", async () => {
    const wrapper = await mountSettled();

    await wrapper.get('[data-test-id="mobile-menu-brand"]').trigger("click");

    expect(wrapper.emitted("close")).toBeUndefined();

    await wrapper.get('[data-test-id="mobile-menu-overlay"]').trigger("click");

    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("closes on Escape inside the menu", async () => {
    const wrapper = await mountSettled();

    await wrapper.get('[data-test-id="mobile-menu-brand"]').trigger("keydown", { key: "Escape" });

    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("takes the focus when it opens, so Escape reaches it from the keyboard", async () => {
    const wrapper = mountMenu({ attachTo: document.body });
    await nextTick();

    expect(document.activeElement).toBe(wrapper.element);
  });

  it("shows a guest the store's white-labeling logos, never the theme logo", async () => {
    const THEME_LOGO = "https://cdn.example.com/theme-inverted.svg";
    const STORE_LOGOS = ["https://cdn.example.com/store.svg", "https://cdn.example.com/store-white.svg"];
    state.openedItem.value = undefined;
    [whiteLabeling.logoUrl.value, whiteLabeling.darkLogoUrl.value] = STORE_LOGOS;

    // The logo renders its own images; the rest of the menu stays stubbed.
    const wrapper = shallowMount(MobileMenu, {
      global: {
        mocks: {
          $t: (key: string) => key,
          $cfg: { logo_inverted_image: THEME_LOGO },
          $context: { storeName: "Store" },
        },
        stubs: { VcIcon: true, RouterLink: true, AppLogo: false, VcImage },
      },
    });
    await nextTick();

    const sources = wrapper
      .get('[data-test-id="mobile-menu-brand"]')
      .findAll("img")
      .map((img) => img.attributes("src"));

    expect(sources).toEqual(STORE_LOGOS);
    expect(sources).not.toContain(THEME_LOGO);
  });
});
