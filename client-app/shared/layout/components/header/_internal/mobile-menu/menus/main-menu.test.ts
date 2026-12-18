import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import MainMenu from "./main-menu.vue";
import type { ExtendedMenuLinkType } from "@/core/types";

const state = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return { isAuthenticated: ref(true) };
});

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));

vi.mock("@/core/composables", async () => {
  const { ref } = await import("vue");
  const section = (id: string): ExtendedMenuLinkType => ({ id, title: id, children: [{}] });

  return {
    useCurrency: () => ({ supportedCurrencies: ref([{ code: "USD" }, { code: "EUR" }]) }),
    useNavigations: () => ({
      mobileMainMenuItems: ref([{ id: "catalog", title: "catalog" }]),
      mobilePurchasingMenuItem: ref(section("purchasing")),
      mobileMarketingMenuItem: ref(section("marketing")),
      mobileUserMenuItem: ref(section("user")),
      mobileCorporateMenuItem: ref(section("corporate")),
      mobileRegisteredAccountSections: ref([section("hub")]),
    }),
  };
});

vi.mock("@/shared/account", async () => {
  const { ref } = await import("vue");

  return {
    useSignMeOut: () => ({ signMeOut: vi.fn() }),
    useUser: () => ({
      user: ref({ userName: "jo.lee", contact: { fullName: "Jo Lee" } }),
      operator: ref(null),
      isAuthenticated: state.isAuthenticated,
      isCorporateMember: ref(true),
    }),
    useImpersonate: () => ({ reverting: ref(false), backToOperatorLabel: ref(""), backToOperator: vi.fn() }),
  };
});

const MobileMenuLink = defineComponent({
  name: "MobileMenuLink",
  props: { link: { type: Object, required: true }, size: { type: String, default: undefined } },
  template: `<a data-test-id="row" :data-size="size">{{ link.title ?? link.id }}</a>`,
});

const LinkDefault = defineComponent({
  name: "LinkDefault",
  props: { item: { type: Object, required: true } },
  template: `<a data-test-id="main-item">{{ item.title }}</a>`,
});

const ExtensionPoint = defineComponent({ template: `<slot :extensionProps="{}" />` });

function mountMenu() {
  return mount(MainMenu, {
    props: { menuItem: { title: "home", route: "/" } },
    global: {
      components: { ExtensionPoint },
      stubs: { MobileMenuLink, LinkDefault, VcIcon: true, VcImage: true, VcLoaderOverlay: true, teleport: true },
      mocks: { $t: (key: string) => key },
    },
  });
}

const rows = (wrapper: ReturnType<typeof mountMenu>) => wrapper.findAll("[data-test-id='row']");

beforeEach(() => {
  state.isAuthenticated.value = true;
});

enableAutoUnmount(afterEach);

describe("MainMenu rows", () => {
  it("sets every row of the signed-in outline in the large size", () => {
    const found = rows(mountMenu());

    expect(found.map((row) => row.text())).toEqual([
      "home",
      "hub",
      "purchasing",
      "marketing",
      "corporate",
      "user",
      "settings",
    ]);
    expect(found.map((row) => row.attributes("data-size"))).toEqual(Array(found.length).fill("lg"));
  });

  it("sets the guest rows in the large size, with the guest spacing", () => {
    state.isAuthenticated.value = false;

    const found = rows(mountMenu());
    const guest = found.filter((row) => row.classes().includes("main-menu__link--guest"));

    expect(guest.map((row) => row.text())).toEqual([
      "shared.layout.header.link_sign_in",
      "shared.layout.header.link_register_now",
    ]);
    expect(found.map((row) => row.attributes("data-size"))).toEqual(Array(found.length).fill("lg"));
  });
});

describe("MainMenu groups", () => {
  it.each([true, false])("sets the account modifier on the second group only (signed in: %s)", (isAuthenticated) => {
    state.isAuthenticated.value = isAuthenticated;

    const groups = mountMenu().findAll('[data-test-id="main-menu-group"]');

    expect(groups.map((group) => group.classes().includes("main-menu__group--account"))).toEqual([false, true]);
  });
});
