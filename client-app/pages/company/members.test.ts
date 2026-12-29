import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createI18n } from "vue-i18n";
import { PlatformPermissions, XApiPermissions } from "@/core/enums";
import Members from "./members.vue";
import type { FacetItemType } from "@/core/types";
import type { ExtendedContactType } from "@/shared/company";

const mocks = await vi.hoisted(async () => {
  const { defineComponent, h, ref } = await import("vue");

  const filtersOptions = {
    props: { facets: Array, open: Boolean, appliedCount: Number, dirty: Boolean, loading: Boolean },
    emits: ["update:facets", "update:open", "apply", "reset", "hide"],
    setup: () => () => h("div"),
  };

  return {
    isMobile: ref(false),
    selectableFacets: ref<FacetItemType[]>([]),
    appliedFacets: ref<FacetItemType[]>([]),
    numberOfFacetsApplied: ref(0),
    calls: [] as string[],
    DesktopFilters: defineComponent(filtersOptions),
    MobileFilters: defineComponent({ ...filtersOptions }),
    Chips: defineComponent({
      props: { facets: Array },
      emits: { remove: () => true, reset: () => true },
      setup: () => () => h("div"),
    }),
    contacts: ref<ExtendedContactType[]>([]),
    permissions: ref<string[]>([]),
    openModal: vi.fn(),
    resendInvite: vi.fn(),
    removeMember: vi.fn(),
    Card: defineComponent({
      props: { contact: { type: Object, required: true }, status: String },

      setup:
        (_, { slots }) =>
        () =>
          h("div", slots.actions?.()),
    }),
    Menu: defineComponent({
      props: {
        contactStatus: String,
        canEditOrganization: Boolean,
        canLoginOnBehalf: Boolean,
        compact: Boolean,
        ariaLabel: String,
      },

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
    EditRole: defineComponent({ setup: () => () => h("div") }),
    Empty: defineComponent({ setup: () => () => h("div") }),
  };
});

vi.mock("@vueuse/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@vueuse/core")>()),
  useBreakpoints: () => ({ smaller: () => mocks.isMobile }),
}));

vi.mock("vue-router", () => ({ useRouter: () => ({ push: vi.fn(), resolve: () => ({ path: "/confirm" }) }) }));

vi.mock("@/core/composables", () => ({
  usePageHead: vi.fn(),
  useErrorsTranslator: () => ({ translate: vi.fn() }),
}));
vi.mock("@/core/composables/useModuleSettings", () => ({
  useModuleSettings: () => ({ getModuleSettings: () => ({}) }),
}));

vi.mock("@/shared/account", async () => {
  const { ref } = await import("vue");
  return {
    useUser: () => ({
      user: ref({ memberId: "me" }),
      organization: ref({ id: "org-1" }),
      checkPermissions: (permission: string) => mocks.permissions.value.includes(permission),
    }),
  };
});

vi.mock("@/shared/company", async () => {
  const { ref } = await import("vue");
  return {
    EditCustomerRoleModal: mocks.EditRole,
    InviteMemberModal: mocks.Empty,
    MemberCard: mocks.Card,
    MemberStatus: mocks.Empty,
    MembersDesktopFilters: mocks.DesktopFilters,
    MembersDropdownMenu: mocks.Menu,
    MembersFilterChips: mocks.Chips,
    MembersMobileFilters: mocks.MobileFilters,
    translateRoleName: vi.fn(),
    useOrganizationContacts: () => ({
      loading: ref(false),
      page: ref(1),
      pages: ref(1),
      sort: ref({ column: "", direction: "" }),
      keyword: ref(""),
      filter: ref(""),
      roleIds: ref([]),
      statuses: ref([]),
      contacts: mocks.contacts,
      fetchContacts: () => {
        mocks.calls.push("fetch");
        return new Promise(() => {});
      },
      resendInvite: mocks.resendInvite,
      removeMemberFromOrganization: mocks.removeMember,
    }),
  };
});

vi.mock("@/shared/company/composables/useAssignableCompanyRoles", async () => {
  const { ref } = await import("vue");
  return { useAssignableCompanyRoles: () => ({ roles: ref([]), loading: ref(false) }) };
});

vi.mock("@/shared/company/composables/useOrganizationContactsFilterFacets", async () => {
  const { ref } = await import("vue");
  return {
    useOrganizationContactsFilterFacets: () => ({
      selectableFacets: mocks.selectableFacets,
      appliedFacets: mocks.appliedFacets,
      isFacetsDirty: ref(false),
      numberOfFacetsApplied: mocks.numberOfFacetsApplied,
      applyFacets: () => mocks.calls.push("applyFacets"),
      resetFacets: () => mocks.calls.push("resetFacets"),
      resetFacetItem: (item: object) => mocks.calls.push(`resetFacetItem ${JSON.stringify(item)}`),
      resetSelectableToAppliedFacets: () => mocks.calls.push("restoreSelection"),
    }),
  };
});

vi.mock("@/shared/modal", () => ({ useModal: () => ({ openModal: mocks.openModal }) }));
vi.mock("@/shared/notification", () => ({ useNotifications: () => ({ success: vi.fn(), error: vi.fn() }) }));

const i18n = createI18n({
  legacy: false,
  locale: "en",
  messages: { en: { common: { labels: { actions_for: "Actions for {name}" } } } },
  missingWarn: false,
  fallbackWarn: false,
});

function contact(id: string, overrides: Partial<ExtendedContactType> = {}) {
  return {
    id,
    fullName: id,
    statusInOrganization: "Approved",
    securityAccounts: [],
    extended: { emails: [], roles: [] },
    ...overrides,
  } as unknown as ExtendedContactType;
}

function mountPage() {
  const wrapper = mount(Members, {
    global: {
      plugins: [i18n],
      mocks: { $can: () => false, $permissions: { xApi: {} } },
      stubs: {
        VcTable: mocks.Table,
        VcWidget: mocks.Widget,
        VcTypography: true,
        VcButton: true,
        VcInput: true,
        VcEmptyView: true,
      },
    },
  });

  return {
    wrapper,
    cards: () => wrapper.findAllComponents(mocks.Card),
    menuOf: (index: number) => wrapper.findAllComponents(mocks.Card)[index].findComponent(mocks.Menu),
  };
}

enableAutoUnmount(afterEach);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.openModal.mockReturnValue(vi.fn());
  mocks.permissions.value = [XApiPermissions.CanEditOrganization];
  mocks.contacts.value = [contact("ann")];
  mocks.isMobile.value = false;
  mocks.selectableFacets.value = [];
  mocks.appliedFacets.value = [];
  mocks.numberOfFacetsApplied.value = 0;
  mocks.calls.length = 0;
});

describe("company members page: mobile cards", () => {
  it("turns the rows into cards on a seamless widget below lg", () => {
    const { wrapper, cards } = mountPage();

    expect(wrapper.findComponent(mocks.Widget).props("seamlessBelow")).toBe("lg");
    expect(wrapper.findComponent(mocks.Table).props()).toMatchObject({ mobileCards: true, mobileBreakpoint: "lg" });
    expect(cards()).toHaveLength(1);
  });

  it("shows a member locked in the organization as blocked, in the card and in the menu", () => {
    mocks.contacts.value = [contact("ann", { isLockedInOrganization: true }), contact("bob")];
    const { cards, menuOf } = mountPage();

    expect(cards().map((card) => card.props("status"))).toEqual(["Locked", "Approved"]);
    expect(menuOf(0).props("contactStatus")).toBe("Locked");
  });

  it("gives no menu for oneself, nor without permissions", async () => {
    mocks.contacts.value = [contact("me"), contact("ann")];
    const { menuOf } = mountPage();

    expect(menuOf(0).exists()).toBe(false);
    expect(menuOf(1).props()).toMatchObject({ compact: true, canEditOrganization: true, canLoginOnBehalf: false });

    mocks.permissions.value = [];
    await flushPromises();
    expect(menuOf(1).exists()).toBe(false);
  });

  it("gives a menu to log in on behalf of members with an account", () => {
    mocks.permissions.value = [PlatformPermissions.CanImpersonate];
    mocks.contacts.value = [
      contact("ann", { securityAccounts: [{ id: "acc" }] } as Partial<ExtendedContactType>),
      contact("bob"),
    ];
    const { menuOf } = mountPage();

    expect(menuOf(0).props()).toMatchObject({ canLoginOnBehalf: true, canEditOrganization: false });
    expect(menuOf(1).exists()).toBe(false);
  });

  it.each<[string[], Partial<ExtendedContactType>, boolean]>([
    [
      [XApiPermissions.CanEditOrganization, PlatformPermissions.CanImpersonate],
      { statusInOrganization: "Approved" },
      true,
    ],
    [
      [XApiPermissions.CanEditOrganization, PlatformPermissions.CanImpersonate],
      { statusInOrganization: "Invited" },
      false,
    ],
    [[XApiPermissions.CanEditOrganization], { statusInOrganization: "Approved" }, false],
  ])(
    "offers login on behalf, in the card and in the table row, with permissions %j to a member %j: %s",
    (permissions, overrides, expectedCanLogin) => {
      mocks.permissions.value = permissions;
      mocks.contacts.value = [
        contact("ann", { securityAccounts: [{ id: "acc" }], ...overrides } as Partial<ExtendedContactType>),
      ];
      const menus = mountPage().wrapper.findAllComponents(mocks.Menu);

      expect(menus.map((menu) => menu.props("compact"))).toEqual([true, false]);
      expect(menus.map((menu) => menu.props("canLoginOnBehalf"))).toEqual([expectedCanLogin, expectedCanLogin]);
    },
  );

  it.each([
    ["edit", [], { component: mocks.EditRole }],
    ["remove", [], { props: expect.objectContaining({ title: "shared.company.delete_member_modal.title" }) }],
    ["lockOrUnlock", [], { props: expect.objectContaining({ title: "shared.company.block_member_modal.title" }) }],
    [
      "lockOrUnlock",
      [true],
      { props: expect.objectContaining({ title: "shared.company.unblock_member_modal.title" }) },
    ],
    ["loginOnBehalf", [], { props: expect.objectContaining({ title: "shared.company.login_on_behalf_modal.title" }) }],
    ["revokeInvite", [], { props: expect.objectContaining({ title: "shared.company.revoke_invite_modal.title" }) }],
  ])("opens the dialog of %s %s", (event, args, expected) => {
    mountPage()
      .menuOf(0)
      .vm.$emit(event, ...args);

    expect(mocks.openModal).toHaveBeenCalledExactlyOnceWith(expect.objectContaining(expected));
  });

  it("removes the card's member from the organization", async () => {
    mocks.contacts.value = [contact("ann"), contact("bob")];

    mountPage().menuOf(1).vm.$emit("remove");
    await mocks.openModal.mock.lastCall![0].props.onConfirm();

    expect(mocks.removeMember).toHaveBeenCalledExactlyOnceWith({ contactId: "bob", organizationId: "org-1" });
  });

  it("names the menus of the card and of the table row after the member, an invited one by the email", () => {
    const invited = { fullName: "Invite sent", statusInOrganization: "Invited" };
    mocks.contacts.value = [
      contact("ann", { fullName: "Ann Lee", extended: { emails: ["ann@acme.test"], roles: [] } }),
      contact("bob", { ...invited, extended: { emails: ["bob@acme.test"], roles: [] } }),
      contact("cat", invited),
    ];
    const names = ["Actions for Ann Lee", "Actions for bob@acme.test", "Actions for Invite sent"];
    const menus = mountPage().wrapper.findAllComponents(mocks.Menu);

    expect(menus.map((menu) => menu.props("compact"))).toEqual([true, true, true, false, false, false]);
    expect(menus.map((menu) => menu.props("ariaLabel"))).toEqual([...names, ...names]);
  });

  it("resends the invite of the card's member", async () => {
    mocks.resendInvite.mockResolvedValue({ succeeded: true });

    mountPage().menuOf(0).vm.$emit("resendInvite");
    await flushPromises();

    expect(mocks.resendInvite).toHaveBeenCalledExactlyOnceWith({ memberId: "ann", urlSuffix: "/confirm" });
  });
});

describe("company members page: filters", () => {
  function mountFilters(isMobile = false) {
    mocks.isMobile.value = isMobile;
    const { wrapper } = mountPage();
    mocks.calls.length = 0;

    return {
      wrapper,
      desktop: () => wrapper.findComponent(mocks.DesktopFilters),
      mobile: () => wrapper.findComponent(mocks.MobileFilters),
      current: () => wrapper.findComponent(isMobile ? mocks.MobileFilters : mocks.DesktopFilters),
    };
  }

  it("keeps the filters open when the width crosses lg, both ways", async () => {
    const { desktop, mobile } = mountFilters();

    desktop().vm.$emit("update:open", true);
    mocks.isMobile.value = true;
    await flushPromises();
    expect(desktop().exists()).toBe(false);
    expect(mobile().props("open")).toBe(true);

    mocks.isMobile.value = false;
    await flushPromises();
    expect(mobile().exists()).toBe(false);
    expect(desktop().props("open")).toBe(true);
    expect(mocks.calls).toEqual([]);
  });

  it.each([false, true])(
    "restores the applied selection on hide, not on a plain close (mobile: %s)",
    async (isMobile) => {
      const { current } = mountFilters(isMobile);

      current().vm.$emit("update:open", true);
      await flushPromises();
      current().vm.$emit("update:open", false);
      await flushPromises();
      expect(current().props("open")).toBe(false);
      expect(mocks.calls).toEqual([]);

      current().vm.$emit("update:open", true);
      await flushPromises();
      current().vm.$emit("hide");
      await flushPromises();
      expect(current().props("open")).toBe(false);
      expect(mocks.calls).toEqual(["restoreSelection"]);
    },
  );

  it.each([
    ["apply", false, "applyFacets"],
    ["apply", true, "applyFacets"],
    ["reset", false, "resetFacets"],
    ["reset", true, "resetFacets"],
  ])("on %s (mobile: %s) starts the request before the panel restores the selection", (event, isMobile, first) => {
    const { current } = mountFilters(isMobile);

    current().vm.$emit(event);
    current().vm.$emit("hide");

    expect(mocks.calls).toEqual([first, "fetch", "restoreSelection"]);
  });

  it.each([false, true])("takes the selection of the filters (mobile: %s)", (isMobile) => {
    const facets: FacetItemType[] = [{ label: "Role", paramName: "roleId", type: "terms", values: [] }];

    mountFilters(isMobile).current().vm.$emit("update:facets", facets);

    expect(mocks.selectableFacets.value).toEqual(facets);
  });

  it("shows the chips of the applied facets, and removes one or all", async () => {
    const value = { label: "Buyer", value: "buyer", selected: true };
    const facet: FacetItemType = { label: "Role", paramName: "roleId", type: "terms", values: [value] };
    const { wrapper } = mountFilters();
    const chips = () => wrapper.findComponent(mocks.Chips);

    expect(chips().exists()).toBe(false);

    mocks.appliedFacets.value = [facet];
    mocks.numberOfFacetsApplied.value = 1;
    await flushPromises();
    expect(chips().props("facets")).toEqual([facet]);

    chips().vm.$emit("remove", facet, value);
    expect(mocks.calls).toEqual(['resetFacetItem {"paramName":"roleId","value":"buyer"}', "fetch"]);

    mocks.calls.length = 0;
    chips().vm.$emit("reset");
    expect(mocks.calls).toEqual(["resetFacets", "fetch"]);
  });
});
