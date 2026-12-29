import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createI18n } from "vue-i18n";
import { AddressType } from "@/core/enums";
import CompanyAddresses from "./company-addresses.vue";
import type { MemberAddressType } from "@/core/api/graphql/types";

const mocks = await vi.hoisted(async () => {
  const { defineComponent, h, ref } = await import("vue");
  const cardProps = { address: { type: Object, required: true } } as const;

  return {
    addresses: ref<MemberAddressType[]>([]),
    sort: ref({ column: "", direction: "" }),
    page: ref(1),
    pages: ref(1),
    loading: ref(false),
    useAddresses: vi.fn(),
    addToFavorite: vi.fn(),
    removeFromFavorite: vi.fn(),
    updateMemberAddresses: vi.fn(),
    deleteMemberAddresses: vi.fn(),
    notify: vi.fn(),
    openModal: vi.fn(),
    closeModal: vi.fn(),
    addOrUpdateAddresses: vi.fn(),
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
      props: {
        items: { type: Array, default: () => [] },
        columns: { type: Array<VcTableColumnType>, default: () => [] },
        loading: Boolean,
        mobileCards: Boolean,
        mobileBreakpoint: String,
      },

      emits: { headerClick: (sort: unknown) => !!sort, pageChanged: (page: number) => page > 0 },

      setup:
        (props, { slots }) =>
        () =>
          h("div", [props.items.map((item) => slots["mobile-item"]?.({ item })), slots["desktop-body"]?.()]),
    }),
    EmptyView: defineComponent({
      setup:
        (_, { slots }) =>
        () =>
          h("div", slots.button?.()),
    }),
    Button: defineComponent({ emits: { click: () => true }, setup: () => () => h("div") }),
    Icon: defineComponent({
      props: { name: String, color: String },
      emits: { click: () => true },
      setup: () => () => h("i"),
    }),
    Modal: defineComponent({ setup: () => () => h("div") }),
  };
});

vi.mock("../composables/useCurrentOrganizationAddresses", async (importOriginal) => {
  const original = await importOriginal<typeof import("../composables/useCurrentOrganizationAddresses")>();

  return {
    useCurrentOrganizationAddresses: (organizationId: () => string, itemsPerPage: number) => {
      const { addOrUpdateAddresses, removeAddresses } = original.useCurrentOrganizationAddresses(organizationId);

      mocks.useAddresses(organizationId(), itemsPerPage);
      mocks.addOrUpdateAddresses.mockImplementation(addOrUpdateAddresses);
      mocks.removeAddresses.mockImplementation(removeAddresses);

      return {
        addresses: mocks.addresses,
        sort: mocks.sort,
        page: mocks.page,
        pages: mocks.pages,
        removeAddresses: mocks.removeAddresses,
        addOrUpdateAddresses: mocks.addOrUpdateAddresses,
        addAddressToFavorite: mocks.addToFavorite,
        removeAddressFromFavorite: mocks.removeFromFavorite,
        loading: mocks.loading,
      };
    },
  };
});

vi.mock("@/core/api/graphql/account", () => ({
  addAddressToFavorites: vi.fn(),
  deleteMemberAddresses: mocks.deleteMemberAddresses,
  removeAddressFromFavorites: vi.fn(),
  updateMemberAddresses: mocks.updateMemberAddresses,
}));
vi.mock("@/core/api/graphql/organization", async () => {
  const { ref } = await import("vue");
  return { useGetCurrentOrganizationAddressesQuery: () => ({ result: ref(), loading: ref(false) }) };
});
vi.mock("@/shared/account/components/address-dropdown-menu.vue", () => ({ default: mocks.Menu }));
vi.mock("./add-or-update-company-address-modal.vue", () => ({ default: mocks.Modal }));
vi.mock("./company-address-card.vue", () => ({ default: mocks.Card }));
vi.mock("@/shared/modal", () => ({ useModal: () => ({ openModal: mocks.openModal }) }));
vi.mock("@/shared/notification", () => ({ useNotifications: () => ({ success: mocks.notify }) }));

const i18n = createI18n({
  legacy: false,
  locale: "en",
  messages: { en: { common: { labels: { actions_for: "Actions for {name}" } } } },
  missingWarn: false,
  fallbackWarn: false,
});

const SLOT = { template: "<div><slot /></div>" };

function mountAddresses(editable = true) {
  const wrapper = mount(CompanyAddresses, {
    props: { organizationId: "org-1", editable },
    global: {
      plugins: [i18n],
      stubs: {
        VcWidget: SLOT,
        VcTypography: SLOT,
        VcButton: mocks.Button,
        VcTable: mocks.Table,
        VcEmptyView: mocks.EmptyView,
        VcTooltip: { template: "<div><slot name='trigger' /></div>" },
        VcChip: SLOT,
        VcIcon: mocks.Icon,
      },
    },
  });

  return {
    wrapper,
    table: () => wrapper.findComponent(mocks.Table),
    menus: () => wrapper.findAllComponents(mocks.Menu),
    add: () => wrapper.findAllComponents(mocks.Button),
  };
}

const plain = { id: "a-1", isDefault: false, isFavorite: false, postalCode: "1" } as MemberAddressType;
const favorite = { ...plain, id: "a-2", isFavorite: true } as MemberAddressType;

enableAutoUnmount(afterEach);

beforeEach(() => {
  mocks.addresses.value = [];
  mocks.sort.value = { column: "", direction: "" };
  mocks.page.value = 1;
  mocks.pages.value = 1;
  mocks.loading.value = false;
  vi.resetAllMocks();
  mocks.openModal.mockReturnValue(mocks.closeModal);
});

describe("CompanyAddresses", () => {
  it("loads the addresses of the organization", () => {
    mountAddresses();

    expect(mocks.useAddresses).toHaveBeenCalledExactlyOnceWith("org-1", 10);
  });

  it("turns the rows into cards below lg", () => {
    mocks.addresses.value = [plain, favorite];
    const { wrapper, table } = mountAddresses();

    expect(table().props()).toMatchObject({ mobileCards: true, mobileBreakpoint: "lg" });
    expect(wrapper.findAllComponents(mocks.Card).map((card) => card.props("address"))).toEqual([plain, favorite]);
  });

  it("gives the menus, the actions column and the add button to those who can edit the organization only", async () => {
    mocks.addresses.value = [plain];
    const { wrapper, table, menus, add } = mountAddresses();
    const hasActionsColumn = () =>
      table()
        .props("columns")
        .some(({ id }) => id === "id");

    expect(menus().map((menu) => menu.props("address"))).toEqual([plain, plain]);
    expect(menus().map((menu) => menu.props("compact"))).toEqual([true, false]);
    expect(hasActionsColumn()).toBe(true);
    expect(add()).toHaveLength(1);

    await wrapper.setProps({ editable: false });

    expect(wrapper.findComponent(mocks.Card).exists()).toBe(true);
    expect(menus()).toHaveLength(0);
    expect(hasActionsColumn()).toBe(false);
    expect(add()).toHaveLength(0);
  });

  it("offers to add the first address to those who can edit the organization only", async () => {
    const { wrapper, table, add } = mountAddresses();

    expect(table().exists()).toBe(false);
    add()[0].vm.$emit("click");
    expect(mocks.openModal).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ component: mocks.Modal }));

    await wrapper.setProps({ editable: false });
    expect(wrapper.findComponent(mocks.EmptyView).exists()).toBe(true);
    expect(add()).toHaveLength(0);
  });

  it("shows the table, not the empty view, while the addresses are loading", () => {
    mocks.loading.value = true;
    const { wrapper, table, add } = mountAddresses();

    expect(table().props("loading")).toBe(true);
    expect(add()).toHaveLength(1);
    expect(wrapper.findComponent(mocks.EmptyView).exists()).toBe(false);
  });

  it("runs the menu's actions on the card's address", async () => {
    mocks.addresses.value = [plain, favorite];
    const [plainMenu, favoriteMenu] = mountAddresses().menus();

    plainMenu.vm.$emit("toggleFavorite");
    favoriteMenu.vm.$emit("toggleFavorite");
    await flushPromises();

    expect(mocks.addToFavorite).toHaveBeenCalledExactlyOnceWith("a-1");
    expect(mocks.removeFromFavorite).toHaveBeenCalledExactlyOnceWith("a-2");

    favoriteMenu.vm.$emit("edit");
    expect(mocks.openModal).toHaveBeenLastCalledWith(
      expect.objectContaining({ component: mocks.Modal, props: expect.objectContaining({ address: favorite }) }),
    );

    plainMenu.vm.$emit("delete");
    expect(mocks.openModal).toHaveBeenLastCalledWith(expect.objectContaining({ component: "VcConfirmationModal" }));

    await mocks.openModal.mock.lastCall![0].props.onConfirm();
    expect(mocks.removeAddresses).toHaveBeenCalledExactlyOnceWith([plain]);
    expect(mocks.closeModal).toHaveBeenCalledOnce();
  });

  it("runs the menu's actions on the row's address", async () => {
    mocks.addresses.value = [plain, favorite];
    const rowMenu = mountAddresses().menus()[3];

    rowMenu.vm.$emit("toggleFavorite");
    await flushPromises();
    expect(mocks.removeFromFavorite).toHaveBeenCalledExactlyOnceWith("a-2");

    rowMenu.vm.$emit("edit");
    expect(mocks.openModal.mock.lastCall![0].props.address).toEqual(favorite);

    rowMenu.vm.$emit("delete");
    await mocks.openModal.mock.lastCall![0].props.onConfirm();
    expect(mocks.removeAddresses).toHaveBeenCalledExactlyOnceWith([favorite]);
  });

  it.each([
    ["Main st 1, Boston, MA", { line1: "Main st 1", city: "Boston", regionName: "MA" }],
    ["Boston, MA", { city: "Boston", regionName: "MA" }],
  ])("shows the address of the row as %s", (text, address) => {
    mocks.addresses.value = [{ ...plain, ...address }];
    const cells = mountAddresses().wrapper.findAll("td");

    expect(cells.map((cell) => cell.text())).toContain(text);
  });

  it("names the menus of the card and of the table row after the street and the city", () => {
    mocks.addresses.value = [
      { ...plain, line1: "Main st 1", line2: "Suite 5", city: "Boston" },
      { ...favorite, line1: "Main st 1", line2: "Suite 5", city: "Austin" },
    ];
    const names = ["Actions for Main st 1, Suite 5, Boston", "Actions for Main st 1, Suite 5, Austin"];
    const menus = mountAddresses().menus();

    expect(menus.map((menu) => menu.props("compact"))).toEqual([true, true, false, false]);
    expect(menus.map((menu) => menu.props("ariaLabel"))).toEqual([...names, ...names]);
  });

  it("toggles the favorite address by the icon of the row", async () => {
    mocks.addresses.value = [plain, favorite];
    const icons = mountAddresses()
      .wrapper.findAllComponents(mocks.Icon)
      .filter((icon) => icon.props("name") === "whishlist");

    expect(icons.map((icon) => icon.props("color"))).toEqual(["--color-neutral-400", "primary"]);

    icons.forEach((icon) => icon.vm.$emit("click"));
    await flushPromises();

    expect(mocks.addToFavorite).toHaveBeenCalledExactlyOnceWith("a-1");
    expect(mocks.removeFromFavorite).toHaveBeenCalledExactlyOnceWith("a-2");
  });

  it("does not delete the default address", () => {
    mocks.addresses.value = [{ ...plain, isDefault: true }];

    mountAddresses().menus()[0].vm.$emit("delete");

    expect(mocks.openModal).not.toHaveBeenCalled();
  });

  it("goes to the previous page after the last page loses its only address", async () => {
    mocks.addresses.value = [plain];
    mocks.page.value = 2;
    mocks.pages.value = 2;
    mocks.deleteMemberAddresses.mockImplementation(() => {
      mocks.pages.value = 1;
    });

    mountAddresses().menus()[0].vm.$emit("delete");
    await mocks.openModal.mock.lastCall![0].props.onConfirm();

    expect(mocks.page.value).toBe(1);
  });

  it("stays on the first page after a deletion there removes the last page", async () => {
    mocks.addresses.value = [plain];
    mocks.pages.value = 2;
    mocks.deleteMemberAddresses.mockImplementation(() => {
      mocks.pages.value = 1;
    });

    mountAddresses().menus()[0].vm.$emit("delete");
    await mocks.openModal.mock.lastCall![0].props.onConfirm();

    expect(mocks.page.value).toBe(1);
  });

  it("saves the address for billing and shipping and closes the modal", async () => {
    mocks.addresses.value = [plain];

    mountAddresses().add()[0].vm.$emit("click");
    await mocks.openModal.mock.lastCall![0].props.onResult({ ...plain });

    expect(mocks.addOrUpdateAddresses).toHaveBeenCalledExactlyOnceWith([
      { ...plain, addressType: AddressType.BillingAndShipping },
    ]);
    expect(mocks.closeModal).toHaveBeenCalledOnce();
  });

  it("changes the page, and starts from the first one after sorting", () => {
    mocks.addresses.value = [plain];
    const scroll = vi.spyOn(window, "scroll").mockImplementation(() => {});
    const { table } = mountAddresses();

    table().vm.$emit("pageChanged", 2);
    expect(mocks.page.value).toBe(2);
    expect(scroll).toHaveBeenCalledOnce();

    table().vm.$emit("headerClick", { column: "line1", direction: "asc" });
    expect(mocks.sort.value).toEqual({ column: "line1", direction: "asc" });
    expect(mocks.page.value).toBe(1);
  });

  describe.each([
    ["edit", "onResult", mocks.updateMemberAddresses],
    ["delete", "onConfirm", mocks.deleteMemberAddresses],
  ])("%s dialog confirmed after the session has lost the organization", (event, done, request) => {
    function openAndLoseOrganization() {
      mocks.addresses.value = [plain];
      const { wrapper, menus } = mountAddresses();
      menus()[0].vm.$emit(event);
      const { props } = mocks.openModal.mock.lastCall![0];

      wrapper.unmount();

      return { confirm: () => props[done]({ ...plain }) };
    }

    it("sends the request with the id of the organization", async () => {
      const { confirm } = openAndLoseOrganization();

      await confirm();

      expect(request).toHaveBeenCalledOnce();
      expect(request.mock.lastCall).toContain("org-1");
      expect(mocks.notify).toHaveBeenCalledOnce();
      expect(mocks.closeModal).toHaveBeenCalledOnce();
    });

    it("tells no success when the request is refused", async () => {
      request.mockRejectedValue(new Error("Unauthorized"));
      const { confirm } = openAndLoseOrganization();

      await expect(confirm()).rejects.toThrow("Unauthorized");

      expect(mocks.notify).not.toHaveBeenCalled();
      expect(mocks.closeModal).not.toHaveBeenCalled();
    });
  });
});
