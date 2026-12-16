import { enableAutoUnmount, flushPromises, mount, RouterLinkStub } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, nextTick } from "vue";
import { ROUTES } from "@/router/routes/constants";
import { VcButton, VcPopover } from "@/ui-kit/components/molecules";
import AccountMenu from "./account-menu.vue";
import type { VueWrapper } from "@vue/test-utils";

type ContactType = { firstName: string; lastName: string; fullName: string };
type UserType = { userName: string; email?: string; contact?: ContactType };

const state = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return {
    isAuthenticated: ref(true),
    user: ref<UserType | undefined>(),
    organization: ref<{ name: string } | null>(null),
    reverting: ref(false),
    backToOperatorLabel: ref(""),
    signMeOut: vi.fn(),
    backToOperator: vi.fn(),
  };
});

vi.mock("@/shared/account/composables/useUser", () => ({
  useUser: () => ({ isAuthenticated: state.isAuthenticated, user: state.user, organization: state.organization }),
}));

vi.mock("@/shared/account/composables/useSignMeOut", () => ({
  useSignMeOut: () => ({ signMeOut: state.signMeOut }),
}));

vi.mock("@/shared/account/composables/useImpersonate", () => ({
  useImpersonate: () => ({
    reverting: state.reverting,
    backToOperatorLabel: state.backToOperatorLabel,
    backToOperator: state.backToOperator,
  }),
}));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({
    t: (key: string, params?: object) => (params ? `${key} ${JSON.stringify(params)}` : key),
  }),
}));

enableAutoUnmount(afterEach);

const PanelStub = defineComponent({
  name: "AccountMenuPanel",

  props: {
    initials: { type: String, default: "" },
    name: { type: String, default: "" },
    organizationName: { type: String, default: undefined },
    email: { type: String, default: undefined },
    operatorLabel: { type: String, default: undefined },
  },

  emits: { navigate: () => true, signOut: () => true, backToOperator: () => true },

  template: `
    <div data-test-id="test-panel">
      <button type="button" data-test-id="test-navigate" @click="$emit('navigate')">Go</button>
      <button type="button" data-test-id="test-sign-out" @click="$emit('signOut')">Logout</button>
      <button type="button" data-test-id="test-back" @click="$emit('backToOperator')">Back</button>
    </div>
  `,
});

const ITEM = { id: "account", title: "Account menu" };

function mountMenu(): VueWrapper {
  return mount(AccountMenu, {
    props: { item: ITEM },
    attachTo: document.body,
    global: {
      components: { VcButton, VcPopover, RouterLink: RouterLinkStub },
      stubs: {
        AccountMenuPanel: PanelStub,
        VcIcon: { props: ["name"], template: `<i :data-icon="name" />` },
        VcLoaderOverlay: { template: `<div><slot /></div>` },
      },
      mocks: { $t: (key: string) => key },
    },
  });
}

function trigger(wrapper: VueWrapper) {
  return wrapper.get('[data-test-id="account-button"]');
}

async function open(wrapper: VueWrapper): Promise<void> {
  await trigger(wrapper).trigger("click");
  await flushPromises();
  expect(trigger(wrapper).attributes("aria-expanded")).toBe("true");
}

function panel(wrapper: VueWrapper) {
  return wrapper.getComponent(PanelStub);
}

beforeEach(() => {
  state.isAuthenticated.value = true;
  state.user.value = {
    userName: "anne@example.com",
    email: "anne@example.com",
    contact: { firstName: "Anne-Marie", lastName: "Smith", fullName: "Anne-Marie Smith" },
  };
  state.organization.value = null;
  state.reverting.value = false;
  state.backToOperatorLabel.value = "";
  state.signMeOut.mockClear();
  state.backToOperator.mockClear();
});

describe("AccountMenu: guest", () => {
  it("offers a guest a small sign-in button in the avatar's place", () => {
    state.isAuthenticated.value = false;

    const wrapper = mountMenu();
    const button = wrapper.getComponent(VcButton);

    expect(wrapper.find('[data-test-id="account-button"]').exists()).toBe(false);
    expect(button.attributes("data-test-id")).toBe("sign-in-link");
    expect(button.props("size")).toBe("sm");
    expect(button.classes()).toContain("account-menu");
    expect(button.getComponent(RouterLinkStub).props("to")).toBe(ROUTES.SIGN_IN.PATH);
    expect(button.text()).toBe("shared.layout.header.link_sign_in");
  });

  it("shows a signed-in user the avatar and no sign-in button", () => {
    const wrapper = mountMenu();

    expect(wrapper.find('[data-test-id="account-button"]').exists()).toBe(true);
    expect(wrapper.find('[data-test-id="sign-in-link"]').exists()).toBe(false);
  });
});

describe("AccountMenu: trigger", () => {
  it("shows the first letters of the first and the last name", () => {
    expect(trigger(mountMenu()).text()).toBe("AS");
  });

  it("takes the first and the last name over the words of the full name", () => {
    state.user.value = {
      userName: "anne",
      contact: { firstName: "Anne-Marie", lastName: "Smith", fullName: "Dr. Anne-Marie Smith, PhD" },
    };

    expect(trigger(mountMenu()).text()).toBe("AS");
  });

  it("takes the first and the last word of the full name when the contact has no first or last name", () => {
    state.user.value = {
      userName: "jps",
      contact: { firstName: "", lastName: "", fullName: "jean paul sartre" },
    };

    expect(trigger(mountMenu()).text()).toBe("JS");
  });

  it.each([
    ["Mary O'Brien", "MO"],
    ["Mary O’Brien", "MO"],
    ["Anne-Marie Smith", "AS"],
    ["Smith Anne-Marie", "SA"],
    ["Jose\u0301 Garci\u0301a", "JG"],
  ])("keeps apostrophes, hyphens and combining marks inside a word of the full name %s", (fullName, initials) => {
    state.user.value = { userName: "user", contact: { firstName: "", lastName: "", fullName } };

    expect(trigger(mountMenu()).text()).toBe(initials);
  });

  it.each([
    ["john_doe", "JD"],
    ["john-doe", "JD"],
    ["mary.o'brien", "MO"],
    ["mary.o’brien", "MO"],
    ["jose\u0301.garci\u0301a", "JG"],
  ])(
    "takes the words of the user name %s when there is no full name, a hyphen splitting them as _ and . do",
    (userName, initials) => {
      state.user.value = { userName };

      expect(trigger(mountMenu()).text()).toBe(initials);
    },
  );

  it("splits the user name on a hyphen when the contact's full name is empty", () => {
    state.user.value = { userName: "john-doe", contact: { firstName: "", lastName: "", fullName: "" } };

    expect(trigger(mountMenu()).text()).toBe("JD");
  });

  it.each([
    ["anne.smith@acme.co.uk", "AS"],
    ["anne-smith@acme.co.uk", "AS"],
    ["anne@example.com", "A"],
  ])("takes no letter from the domain of an email login %s", (userName, initials) => {
    state.user.value = { userName };

    expect(trigger(mountMenu()).text()).toBe(initials);
  });

  it("takes the full name when the contact has only one of the first and the last name", () => {
    state.user.value = { userName: "cher", contact: { firstName: "cher", lastName: "", fullName: "Cher Sarkisian" } };

    expect(trigger(mountMenu()).text()).toBe("CS");
  });

  it("capitalizes the first letters of the first and the last name", () => {
    state.user.value = { userName: "anne", contact: { firstName: "anne", lastName: "smith", fullName: "anne smith" } };

    expect(trigger(mountMenu()).text()).toBe("AS");
  });

  it("shows one letter for a one-word name", () => {
    state.user.value = { userName: "madonna", contact: { firstName: "", lastName: "", fullName: "Madonna" } };

    expect(trigger(mountMenu()).text()).toBe("M");
  });

  it("shows the user icon when the name has no letters", () => {
    state.user.value = { userName: "12345" };

    const wrapper = mountMenu();

    expect(trigger(wrapper).text()).toBe("");
    expect(trigger(wrapper).find('[data-icon="user"]').exists()).toBe(true);
  });

  it("names the trigger by the menu title and the user's name, and shows the name as its title", () => {
    const button = trigger(mountMenu());

    expect(button.attributes("aria-label")).toBe(
      'shared.layout.header.account_menu.trigger_label {"title":"Account menu","name":"Anne-Marie Smith"}',
    );
    expect(button.attributes("title")).toBe("Anne-Marie Smith");
  });

  it("names the trigger by the menu title alone when the user has no name", () => {
    state.user.value = { userName: "" };

    expect(trigger(mountMenu()).attributes("aria-label")).toBe("Account menu");
  });

  it("announces a dialog and whether it is open", async () => {
    const wrapper = mountMenu();

    expect(trigger(wrapper).attributes("aria-haspopup")).toBe("dialog");
    expect(trigger(wrapper).attributes("aria-expanded")).toBe("false");

    await open(wrapper);
  });

  it("is the header's round pod, opened while the menu is open", async () => {
    const wrapper = mountMenu();

    expect(trigger(wrapper).classes()).toEqual(["header-pod"]);

    await open(wrapper);

    expect(trigger(wrapper).classes()).toEqual(["header-pod", "header-pod--opened"]);
  });
});

describe("AccountMenu: panel", () => {
  it("renders the panel only once the menu is opened", async () => {
    const wrapper = mountMenu();

    expect(wrapper.findComponent(PanelStub).exists()).toBe(false);

    await open(wrapper);

    expect(wrapper.findComponent(PanelStub).exists()).toBe(true);
  });

  it("is a dialog named by the menu title", async () => {
    const wrapper = mountMenu();
    await open(wrapper);
    const dialog = wrapper.get('[role="dialog"]');

    expect(dialog.attributes("aria-label")).toBe("Account menu");
    expect(dialog.find('[data-test-id="test-panel"]').exists()).toBe(true);
  });

  it("passes the initials, the name and the subtitle sources to the panel", async () => {
    state.organization.value = { name: "Acme" };
    const wrapper = mountMenu();

    await open(wrapper);

    expect(panel(wrapper).props()).toMatchObject({
      initials: "AS",
      name: "Anne-Marie Smith",
      organizationName: "Acme",
      email: "anne@example.com",
      operatorLabel: "",
    });
  });

  it("passes the back-to-operator label of an impersonation", async () => {
    state.backToOperatorLabel.value = "Back to Olga";
    const wrapper = mountMenu();

    await open(wrapper);

    expect(panel(wrapper).props("operatorLabel")).toBe("Back to Olga");
  });

  it("closes when the panel navigates", async () => {
    const wrapper = mountMenu();
    await open(wrapper);

    await wrapper.get('[data-test-id="test-navigate"]').trigger("click");
    await flushPromises();

    expect(trigger(wrapper).attributes("aria-expanded")).toBe("false");
  });

  it("closes and signs out", async () => {
    const wrapper = mountMenu();
    await open(wrapper);

    await wrapper.get('[data-test-id="test-sign-out"]').trigger("click");
    await flushPromises();

    expect(trigger(wrapper).attributes("aria-expanded")).toBe("false");
    expect(state.signMeOut).toHaveBeenCalledOnce();
  });

  it("closes and goes back to the operator", async () => {
    const wrapper = mountMenu();
    await open(wrapper);

    await wrapper.get('[data-test-id="test-back"]').trigger("click");
    await flushPromises();

    expect(trigger(wrapper).attributes("aria-expanded")).toBe("false");
    expect(state.backToOperator).toHaveBeenCalledOnce();
  });

  it("shows the loader while switching back to the operator", async () => {
    mountMenu();
    const loader = () => document.body.querySelector('[data-test-id="back-to-operator-loader"]');

    expect(loader()).toBeNull();

    state.reverting.value = true;
    await nextTick();

    expect(loader()?.textContent?.trim()).toBe("shared.layout.header.top_header.switching_back");
  });

  it("closes on Escape pressed outside the menu", async () => {
    const wrapper = mountMenu();
    await open(wrapper);

    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await flushPromises();

    expect(trigger(wrapper).attributes("aria-expanded")).toBe("false");
  });
});
