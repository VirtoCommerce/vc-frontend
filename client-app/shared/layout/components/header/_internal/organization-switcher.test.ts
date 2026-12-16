import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import { VcPopover } from "@/ui-kit/components/molecules";
import OrganizationSwitcher from "./organization-switcher.vue";
import type { ExtendedMenuLinkType } from "@/core/types";
import type { VueWrapper } from "@vue/test-utils";

// Hoisted: the switcher, imported above, reads them while the mocks load.
const { organization, isMultiOrganization } = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return {
    organization: ref<{ id: string; name: string } | undefined>(),
    isMultiOrganization: ref(true),
  };
});

vi.mock("@/shared/account/composables/useUser", () => ({
  useUser: () => ({ organization, isMultiOrganization }),
}));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string, params: Record<string, string>) => `${key} ${JSON.stringify(params)}` }),
}));

// A failed assertion skips a trailing unmount(), and these suites read document.activeElement.
enableAutoUnmount(afterEach);

const OrganizationList = defineComponent({
  name: "OrganizationList",
  emits: { organizationSelected: () => true },
  template: `<button class="test-choose" type="button" @click="$emit('organizationSelected')">Org 2</button>`,
});

const Page = defineComponent({
  components: { OrganizationSwitcher },
  props: { item: { type: Object, required: true } },

  template: `
    <div>
      <OrganizationSwitcher :item="item" />
      <a class="test-next" href="#">All products</a>
    </div>
  `,
});

function mountPage(item: ExtendedMenuLinkType = { id: "organizations", title: "Companies", icon: "case" }): VueWrapper {
  return mount(Page, {
    attachTo: document.body,
    props: { item },
    global: {
      components: { VcPopover },
      stubs: { OrganizationList, VcIcon: { props: ["name"], template: `<i :data-icon="name" />` } },
      mocks: { $t: (key: string) => key },
    },
  });
}

function trigger(wrapper: VueWrapper) {
  return wrapper.get('[data-test-id="organizations-button"]');
}

async function open(wrapper: VueWrapper): Promise<void> {
  await trigger(wrapper).trigger("click");
  await flushPromises();
  expect(trigger(wrapper).attributes("aria-expanded")).toBe("true");
}

beforeEach(() => {
  organization.value = { id: "org-1", name: "Northwind Traders" };
  isMultiOrganization.value = true;
});

describe("OrganizationSwitcher", () => {
  it("renders nothing for a member of one organization", () => {
    isMultiOrganization.value = false;

    expect(mountPage().find('[data-test-id="organizations-button"]').exists()).toBe(false);
  });

  it("is the header's round pod with the item's icon and no caption", () => {
    const button = trigger(mountPage());

    expect(button.classes()).toEqual(["header-pod"]);
    expect(button.find('[data-icon="case"]').exists()).toBe(true);
    expect(button.text()).toBe("");
  });

  it("shows the briefcase for an item without an icon", () => {
    const button = trigger(mountPage({ id: "organizations", title: "Companies" }));

    expect(button.find('[data-icon="briefcase-business"]').exists()).toBe(true);
  });

  it("names the trigger by the menu title and the current organization, and titles it with the organization", () => {
    const button = trigger(mountPage());

    expect(button.attributes("aria-label")).toBe(
      'shared.layout.header.organization_switcher.trigger_label {"title":"Companies","name":"Northwind Traders"}',
    );
    expect(button.attributes("title")).toBe("Northwind Traders");
  });

  it("takes the opened look while the menu is open", async () => {
    const wrapper = mountPage();

    await open(wrapper);

    expect(trigger(wrapper).classes()).toEqual(["header-pod", "header-pod--opened"]);
  });

  it("closes once an organization is chosen", async () => {
    const wrapper = mountPage();
    await open(wrapper);

    await wrapper.get(".test-choose").trigger("click");
    await flushPromises();

    expect(trigger(wrapper).attributes("aria-expanded")).toBe("false");
  });

  it("closes on Escape after focus has left the panel", async () => {
    const wrapper = mountPage();
    await open(wrapper);
    const next = wrapper.get<HTMLElement>(".test-next").element;
    next.focus();

    next.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await flushPromises();

    expect(trigger(wrapper).attributes("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(next);
  });
});
