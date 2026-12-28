import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { nextTick } from "vue";
import { createI18n } from "vue-i18n";
import { VcActionMenu, VcButton, VcMenuItem } from "@/ui-kit/components/molecules";
import { POPOVER_HOST_ID } from "@/ui-kit/constants";
import WishlistDropdownMenu from "./wishlist-dropdown-menu.vue";

const i18n = createI18n({ legacy: false, locale: "en", messages: { en: {} }, missingWarn: false, fallbackWarn: false });

const EDIT = "wishlist-card-edit-menu-item";
const SHARE = "wishlist-card-share-menu-item";
const REMOVE = "wishlist-card-remove-menu-item";

let popoverHost: HTMLElement;

enableAutoUnmount(afterEach);

beforeEach(() => {
  popoverHost = document.createElement("div");
  popoverHost.id = POPOVER_HOST_ID;
  document.body.appendChild(popoverHost);
});

afterEach(() => popoverHost.remove());

function mountMenu(props: { shareable?: boolean; removable?: boolean; compact?: boolean; ariaLabel?: string } = {}) {
  const wrapper = mount(WishlistDropdownMenu, {
    props,
    attachTo: document.body,
    global: { plugins: [i18n], components: { VcActionMenu, VcButton, VcMenuItem }, stubs: { VcIcon: true } },
  });
  const trigger = () => wrapper.findComponent(VcButton);

  return {
    wrapper,
    trigger,
    async open() {
      await trigger().trigger("click");
      await nextTick();
      await nextTick();
      return wrapper.findAllComponents(VcMenuItem);
    },
  };
}

async function openedItemIds(props: Parameters<typeof mountMenu>[0]) {
  return (await mountMenu(props).open()).map((item) => item.attributes("data-test-id"));
}

describe("WishlistDropdownMenu", () => {
  it("offers rename to everyone who can reach the menu", async () => {
    // A co-member of an organization list holds Write and so reaches this menu, but deleting the list is the
    // owner's call — the backend refuses it either way (VCST-6125 follow-up).
    expect(await openedItemIds({})).toEqual([EDIT]);
  });

  it("offers remove to the owner only", async () => {
    expect(await openedItemIds({ removable: true })).toEqual([EDIT, REMOVE]);
  });

  it("offers share to the owner of a corporate list only", async () => {
    expect(await openedItemIds({ shareable: true })).toEqual([EDIT, SHARE]);
  });

  it.each([
    [0, "edit"],
    [1, "share"],
    [2, "remove"],
  ])("item %i emits %s with the focus back on the trigger, where a dialog returns it", async (index, event) => {
    const { wrapper, trigger, open } = mountMenu({ shareable: true, removable: true });

    await (await open())[index].find("button").trigger("click");

    expect(wrapper.emitted(event)).toHaveLength(1);
    expect(document.activeElement).toBe(trigger().element);
  });

  it("shows the cog button, and the ⋮ button when compact", () => {
    expect(mountMenu().trigger().props("icon")).toBe(true);
    expect(mountMenu({ compact: true }).trigger().props("icon")).toBe("ellipsis-vertical");
  });

  it.each([false, true])("names the button after the list, compact: %s", (compact) => {
    const { wrapper, trigger } = mountMenu({ compact, ariaLabel: "Actions for Office" });

    expect(trigger().attributes("aria-label")).toBe("Actions for Office");
    expect(wrapper.findAll('[data-test-id="wishlist-card-menu-button"]')).toHaveLength(1);
  });
});
