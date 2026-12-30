import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { createI18n } from "vue-i18n";
import { VcActionMenu, VcButton, VcMenuItem } from "@/ui-kit/components/molecules";
import { POPOVER_HOST_ID } from "@/ui-kit/constants";
import AddressDropdownMenu from "./address-dropdown-menu.vue";

const mocks = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return { isCorporateMember: ref(false) };
});

vi.mock("@/shared/account/composables/useUser", () => ({
  useUser: () => ({ isCorporateMember: mocks.isCorporateMember }),
}));

const i18n = createI18n({ legacy: false, locale: "en", messages: { en: {} }, missingWarn: false, fallbackWarn: false });

let popoverHost: HTMLElement;

enableAutoUnmount(afterEach);

beforeEach(() => {
  mocks.isCorporateMember.value = false;
  popoverHost = document.createElement("div");
  popoverHost.id = POPOVER_HOST_ID;
  document.body.appendChild(popoverHost);
});

afterEach(() => popoverHost.remove());

function mountMenu(props: { isDefault?: boolean; compact?: boolean; ariaLabel?: string } = {}) {
  const { isDefault = false, ...rest } = props;
  const wrapper = mount(AddressDropdownMenu, {
    props: { address: { isDefault, isFavorite: false, postalCode: "1" }, ...rest },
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

describe("AddressDropdownMenu", () => {
  it("shows the cog button, and the ⋮ button when compact", () => {
    expect(mountMenu().trigger().props("icon")).toBe(true);
    expect(mountMenu({ compact: true }).trigger().props("icon")).toBe("ellipsis-vertical");
  });

  it.each([false, true])("names the button after the record, compact: %s", (compact) => {
    const { trigger } = mountMenu({ compact, ariaLabel: "Actions for Ann" });

    expect(trigger().attributes("aria-label")).toBe("Actions for Ann");
  });

  it("keeps the default name of the cog button", () => {
    expect(mountMenu().trigger().attributes("aria-label")).toBe("common.labels.actions");
  });

  it("asks to edit and to delete, and closes on a choice", async () => {
    const { wrapper, trigger, open } = mountMenu({ compact: true });

    await (await open())[0].find("button").trigger("click");
    expect(wrapper.emitted("edit")).toHaveLength(1);
    expect(trigger().attributes("aria-expanded")).toBe("false");

    await (await open()).at(-1)!.find("button").trigger("click");
    expect(wrapper.emitted("delete")).toHaveLength(1);
  });

  it("disables Delete of the default address and says why", async () => {
    const { open } = mountMenu({ compact: true, isDefault: true });
    const item = (await open()).at(-1)!;

    expect(item.find("button").attributes("disabled")).toBeDefined();
    expect(item.html()).toContain("pages.company.info.address_not_delete_message");
  });

  it("offers the favorite toggle to a corporate member only", async () => {
    expect(await mountMenu({ compact: true }).open()).toHaveLength(2);

    mocks.isCorporateMember.value = true;
    const { wrapper, open } = mountMenu({ compact: true });
    const items = await open();

    expect(items).toHaveLength(3);
    await items[1].find("button").trigger("click");
    expect(wrapper.emitted("toggleFavorite")).toHaveLength(1);
  });
});
