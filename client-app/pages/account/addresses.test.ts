import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createI18n } from "vue-i18n";
import Addresses from "./addresses.vue";
import type { MemberAddressFieldsFragment } from "@/core/api/graphql/types";

const mocks = await vi.hoisted(async () => {
  const { defineComponent, h, ref } = await import("vue");
  const cardProps = { address: { type: Object, required: true } } as const;

  return {
    addresses: ref<MemberAddressFieldsFragment[]>([]),
    openModal: vi.fn(),
    removeAddresses: vi.fn(),
    Card: defineComponent({
      props: cardProps,

      setup:
        (_, { slots }) =>
        () =>
          h("div", slots.actions?.()),
    }),
    Menu: defineComponent({
      props: { ...cardProps, compact: Boolean, ariaLabel: String },
      setup: () => () => h("div"),
    }),
    Table: defineComponent({
      props: { items: { type: Array, default: () => [] }, mobileCards: Boolean, mobileBreakpoint: String },

      setup:
        (props, { slots }) =>
        () =>
          h("div", [props.items.map((item) => slots["mobile-item"]?.({ item })), slots["desktop-body"]?.()]),
    }),
    Widget: defineComponent({
      props: { seamlessBelow: String },

      setup:
        (_, { slots }) =>
        () =>
          h("div", slots["default-container"]?.()),
    }),
    Empty: defineComponent({ setup: () => () => h("div") }),
  };
});

vi.mock("@/core/composables", async () => {
  const { ref } = await import("vue");
  return { usePageHead: vi.fn(), useCountries: () => ({ countries: ref([]), loadCountries: vi.fn() }) };
});

vi.mock("@/shared/account", async () => {
  const { ref } = await import("vue");
  return {
    AddressCard: mocks.Card,
    AddressDropdownMenu: mocks.Menu,
    useCustomerAddresses: () => ({
      loading: ref(false),
      sort: ref({ column: "", direction: "" }),
      page: ref(1),
      pages: ref(1),
      addresses: mocks.addresses,
      fetchAddresses: vi.fn(),
      removeAddresses: mocks.removeAddresses,
      addOrUpdateAddresses: vi.fn(),
    }),
  };
});

vi.mock("@/shared/common", () => ({
  ADDRESS_FORM_FIELD_NAMES: [],
  useFieldErrors: () => ({ showSaveErrors: vi.fn() }),
}));
vi.mock("@/shared/modal", () => ({ useModal: () => ({ openModal: mocks.openModal, closeModal: vi.fn() }) }));
vi.mock("@/shared/notification", () => ({ useNotifications: () => ({ success: vi.fn() }) }));
vi.mock("@/shared/account/components/add-or-update-address-modal.vue", () => ({ default: mocks.Empty }));

const i18n = createI18n({
  legacy: false,
  locale: "en",
  messages: { en: { common: { labels: { actions_for: "Actions for {name}" } } } },
  missingWarn: false,
  fallbackWarn: false,
});

function address(id: string, overrides: Partial<MemberAddressFieldsFragment> = {}) {
  return { id, isDefault: false, isFavorite: false, postalCode: "1", ...overrides } as MemberAddressFieldsFragment;
}

function mountPage() {
  return mount(Addresses, {
    global: {
      plugins: [i18n],
      stubs: {
        VcTable: mocks.Table,
        VcWidget: mocks.Widget,
        VcTypography: true,
        VcButton: true,
        VcEmptyView: true,
      },
    },
  });
}

enableAutoUnmount(afterEach);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.openModal.mockReturnValue(vi.fn());
  mocks.addresses.value = [address("a-1"), address("a-2")];
});

describe("addresses page: mobile cards", () => {
  it("turns the rows into cards on a seamless widget below lg", () => {
    const wrapper = mountPage();

    expect(wrapper.findComponent(mocks.Widget).props("seamlessBelow")).toBe("lg");
    expect(wrapper.findComponent(mocks.Table).props()).toMatchObject({ mobileCards: true, mobileBreakpoint: "lg" });
    expect(wrapper.findAllComponents(mocks.Card).map((card) => card.props("address"))).toEqual(mocks.addresses.value);
  });

  it("runs the menu's actions on the card's address", async () => {
    const menu = mountPage().findAllComponents(mocks.Menu)[1];

    expect(menu.props()).toMatchObject({ compact: true, address: { id: "a-2" } });

    menu.vm.$emit("edit");
    await flushPromises();
    expect(mocks.openModal).toHaveBeenLastCalledWith(
      expect.objectContaining({ props: expect.objectContaining({ address: expect.objectContaining({ id: "a-2" }) }) }),
    );

    menu.vm.$emit("delete");
    await flushPromises();
    expect(mocks.openModal).toHaveBeenLastCalledWith(expect.objectContaining({ component: "VcConfirmationModal" }));

    await mocks.openModal.mock.lastCall![0].props.onConfirm();
    expect(mocks.removeAddresses).toHaveBeenCalledExactlyOnceWith([expect.objectContaining({ id: "a-2" })]);
  });

  it("names the menus of the card and of the table row after the recipient and the street", () => {
    mocks.addresses.value = [
      address("a-1", { firstName: "Ann", lastName: "Lee", line1: "Main st 1", line2: "Suite 5" }),
      address("a-2", { firstName: "Ann", lastName: "Lee", line1: "Oak st 2" }),
      address("a-3", { organization: "Acme", line1: "Elm st 3" }),
      address("a-4", { line1: "Elm st 4" }),
      address("a-5", { name: "USA, Texas, Austin, Elm st 5", line1: "Elm st 5", line2: "Suite 5" }),
      address("a-6", { name: "Head office", line1: "Elm st 6" }),
    ];
    const names = [
      "Actions for Ann Lee, Main st 1, Suite 5",
      "Actions for Ann Lee, Oak st 2",
      "Actions for Acme, Elm st 3",
      "Actions for Elm st 4",
      "Actions for USA, Texas, Austin, Elm st 5, Suite 5",
      "Actions for Head office, Elm st 6",
    ];
    const menus = mountPage().findAllComponents(mocks.Menu);

    expect(menus.map((menu) => menu.props("compact"))).toEqual([...names.map(() => true), ...names.map(() => false)]);
    expect(menus.map((menu) => menu.props("ariaLabel"))).toEqual([...names, ...names]);
  });
});
