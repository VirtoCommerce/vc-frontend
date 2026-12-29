import { enableAutoUnmount, mount, RouterLinkStub } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createI18n } from "vue-i18n";
import { WishlistAccessType, WishlistScopeType } from "@/core/api/graphql/types";
import { VcChip, VcItemCard } from "@/ui-kit/components/molecules";
import WishlistDropdownMenu from "./wishlist-dropdown-menu.vue";
import WishlistMobileCard from "./wishlist-mobile-card.vue";
import WishlistStatus from "./wishlist-status.vue";
import type { WishlistType } from "@/core/api/graphql/types";

const mocks = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return { isCorporateMember: ref(true) };
});

vi.mock("@/shared/account/composables/useUser", () => ({
  useUser: () => ({ isCorporateMember: mocks.isCorporateMember }),
}));

const messages = {
  en: {
    common: { labels: { actions_for: "Actions for {name}" } },
    shared: {
      wishlists: {
        list_card: { last_modified_label: "Last modified: {date}", items_count: "No items | {n} item | {n} items" },
      },
    },
  },
};
const i18n = createI18n({
  legacy: false,
  locale: "en",
  messages,
  datetimeFormats: { en: { short: { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "UTC" } } },
  missingWarn: false,
  fallbackWarn: false,
});

enableAutoUnmount(afterEach);

beforeEach(() => {
  mocks.isCorporateMember.value = true;
});

function mountCard(sharing: { access?: WishlistAccessType; isOwner?: boolean } | null = {}, itemsCount = 3) {
  const list = {
    id: "l-1",
    name: "Office",
    description: "Weekly",
    itemsCount,
    modifiedDate: "2026-12-01T10:00:00Z",
    sharingSetting: sharing && {
      id: "s-1",
      scope: WishlistScopeType.Private,
      access: WishlistAccessType.Write,
      isOwner: true,
      ...sharing,
    },
  } as WishlistType;

  return mount(WishlistMobileCard, {
    props: { list },
    global: {
      plugins: [i18n],
      components: { VcItemCard, VcChip },
      stubs: { VcIcon: true, RouterLink: RouterLinkStub, WishlistDropdownMenu: true },
    },
  });
}

describe("WishlistMobileCard", () => {
  it("links to the list and shows its description, date and number of items", () => {
    const wrapper = mountCard();

    expect(wrapper.findComponent(RouterLinkStub).props("to")).toEqual({
      name: "ListDetails",
      params: { listId: "l-1" },
    });
    expect(wrapper.text()).toContain("Weekly");
    expect(wrapper.text()).toContain("Last modified: 12/01/2026");
    expect(wrapper.findComponent(VcChip).text()).toBe("3 items");
    expect(wrapper.findComponent(VcChip).props("nowrap")).toBe(false);
    expect(mountCard({}, 0).findComponent(VcChip).text()).toBe("No items");
    expect(mountCard({}, 1200).findComponent(VcChip).text()).toBe("1,200 items");
  });

  it("names the menu after the list and offers its owner every choice", () => {
    const menu = mountCard().findComponent(WishlistDropdownMenu);

    expect(menu.props()).toMatchObject({
      compact: true,
      ariaLabel: "Actions for Office",
      shareable: true,
      removable: true,
    });
  });

  it.each([
    ["edit", "settings"],
    ["share", "share"],
    ["remove", "remove"],
  ])("answers the menu's %s with %s and nothing else", (choice, event) => {
    const wrapper = mountCard();

    wrapper.findComponent(WishlistDropdownMenu).vm.$emit(choice);

    expect(Object.keys(wrapper.emitted())).toEqual([event]);
  });

  it("offers no menu for a list the user may only read", () => {
    expect(mountCard({ access: WishlistAccessType.Read }).findComponent(WishlistDropdownMenu).exists()).toBe(false);
  });

  it("lets a co-member who does not own the list neither share nor remove it", () => {
    const menu = mountCard({ isOwner: false }).findComponent(WishlistDropdownMenu);

    expect(menu.props()).toMatchObject({ shareable: false, removable: false });
  });

  it("shows the sharing status, and offers sharing, to a corporate member only", () => {
    expect(mountCard().findComponent(WishlistStatus).props("chip")).toBe(true);
    expect(mountCard(null).findComponent(WishlistStatus).exists()).toBe(false);

    mocks.isCorporateMember.value = false;
    const wrapper = mountCard();

    expect(wrapper.findComponent(WishlistStatus).exists()).toBe(false);
    expect(wrapper.findComponent(WishlistDropdownMenu).props()).toMatchObject({ shareable: false, removable: true });
  });
});
