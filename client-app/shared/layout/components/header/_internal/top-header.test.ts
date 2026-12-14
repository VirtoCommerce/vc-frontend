import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TopHeader from "./top-header.vue";
import PunchoutModeLabel from "@/modules/punchout/components/punchout-mode-label.vue";

const h = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return {
    isAuthenticated: ref(true),
    operator: ref({ userName: "ops@example.com", contact: { fullName: "Olga Operator" } }),
    isPunchoutMode: ref(true),
  };
});

vi.mock("@/shared/account/composables/useUser", () => ({
  useUser: () => ({ isAuthenticated: h.isAuthenticated, operator: h.operator }),
}));

vi.mock("@/modules/punchout/composables/usePunchoutSession", () => ({
  usePunchoutSession: () => ({ isPunchoutMode: h.isPunchoutMode }),
}));

vi.mock("@/core/composables/useModuleSettings", () => ({
  useModuleSettings: () => ({ getSettingValue: () => undefined }),
}));

vi.mock("@/shared/ship-to-location", () => ({
  ShipToSelector: { name: "ShipToSelector", render: () => null },
}));

enableAutoUnmount(afterEach);

function mountHeader() {
  return mount(TopHeader, {
    global: {
      stubs: {
        TopHeaderLink: { template: "<a><slot /></a>" },
        ExtensionPointList: {
          props: ["category"],
          components: { PunchoutModeLabel },
          template: `<span :data-test-id="'test-' + category"><PunchoutModeLabel /></span>`,
        },
        VcIcon: true,
      },
      mocks: { $t: (key: string) => key },
    },
  });
}

describe("TopHeader", () => {
  beforeEach(() => {
    h.isAuthenticated.value = true;
    h.isPunchoutMode.value = true;
  });

  it("shows no account button, operator line or dashboard link", () => {
    const wrapper = mountHeader();

    for (const id of ["account-button", "operator-name-label", "dashboard-link"]) {
      expect(wrapper.find(`[data-test-id="${id}"]`).exists(), id).toBe(false);
    }
  });

  it("keeps the contacts link and the status entries for a signed-in user", () => {
    const wrapper = mountHeader();

    expect(wrapper.find('[data-test-id="contacts-link"]').exists()).toBe(true);
    expect(wrapper.find('[data-test-id="test-topHeaderStatus"]').exists()).toBe(true);
  });

  it("ends the row with the contacts link, so a status entry's divider separates it from the entry", () => {
    const contacts = mountHeader().get('[data-test-id="contacts-link"]').element;

    expect(contacts.parentElement?.lastElementChild).toBe(contacts);
    expect(contacts.previousElementSibling?.querySelector('[data-test-id="punchout-mode-label"]')).not.toBeNull();
  });

  it("ends a guest's row with the contacts link, with no sign-in or sign-up link", () => {
    h.isAuthenticated.value = false;

    const wrapper = mountHeader();
    const contacts = wrapper.get('[data-test-id="contact-us-link"]').element;

    expect(contacts.parentElement?.lastElementChild).toBe(contacts);
    expect(wrapper.find('[data-test-id="sign-in-link"]').exists()).toBe(false);
    expect(wrapper.find('[data-test-id="sign-up-link"]').exists()).toBe(false);
    expect(wrapper.find('[data-test-id="test-topHeaderStatus"]').exists()).toBe(false);
  });
});
