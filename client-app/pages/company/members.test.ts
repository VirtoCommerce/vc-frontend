import { shallowMount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import Members from "./members.vue";
import type { ExtendedContactType } from "@/shared/company";

const mocks = await vi.hoisted(async () => {
  const { defineComponent, ref } = await import("vue");

  return {
    contacts: ref<unknown[]>([]),
    MembersDropdownMenu: defineComponent({
      name: "MembersDropdownMenu",
      props: { canLoginOnBehalf: Boolean },
      template: "<div />",
    }),
    Empty: defineComponent({ template: "<div />" }),
  };
});

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key, te: () => true }) }));
vi.mock("vue-router", () => ({ useRouter: () => ({ push: vi.fn() }) }));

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
      user: ref({ memberId: "operator-member" }),
      organization: ref({ id: "organization" }),
      checkPermissions: () => true,
    }),
  };
});

vi.mock("@/shared/common", () => ({ FacetItem: mocks.Empty }));

vi.mock("@/shared/company", async () => {
  const { ref } = await import("vue");

  return {
    EditCustomerRoleModal: mocks.Empty,
    InviteMemberModal: mocks.Empty,
    MemberStatus: mocks.Empty,
    MembersDropdownMenu: mocks.MembersDropdownMenu,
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
      fetchContacts: vi.fn(),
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
      selectableFacets: ref([]),
      appliedFacets: ref([]),
      isFacetsDirty: ref(false),
      numberOfFacetsApplied: ref(0),
    }),
  };
});

vi.mock("@/shared/modal", () => ({ useModal: () => ({ openModal: vi.fn() }) }));
vi.mock("@/shared/notification", () => ({ useNotifications: () => ({}) }));

type AccountType = NonNullable<ExtendedContactType["securityAccounts"]>[number];

function createAccount(userType: string | null, overrides: Partial<AccountType> = {}) {
  return { id: "target-user", userType, isAdministrator: false, lockedState: false, ...overrides } as AccountType;
}

function createContact(overrides: Partial<ExtendedContactType>) {
  return {
    id: "target-member",
    fullName: "Target",
    securityAccounts: [{ id: "target-user" }],
    extended: { emails: ["target@example.com"], roles: [] },
    ...overrides,
  };
}

function mountPage() {
  return shallowMount(Members, {
    global: {
      mocks: { $t: (key: string) => key, $can: () => true, $permissions: { xApi: {} } },
      config: { warnHandler: () => undefined },
      stubs: {
        MembersDropdownMenu: false,
        VcWidget: { template: "<div><slot name='default-container' /></div>" },
        VcTable: { template: "<table><tbody><slot name='desktop-body' /></tbody></table>" },
      },
    },
  });
}

describe("company members page", () => {
  it.each<[Partial<ExtendedContactType>, boolean]>([
    [{ statusInOrganization: "Approved" }, true],
    [{ statusInOrganization: "Approved", isLockedInOrganization: true }, false],
    [{ statusInOrganization: "Approved", securityAccounts: [] }, false],
    [{ statusInOrganization: "Approved", securityAccounts: [createAccount("Customer")] }, true],
    [{ statusInOrganization: "Approved", securityAccounts: [createAccount("customer")] }, true],
    [{ statusInOrganization: "Approved", securityAccounts: [createAccount("")] }, true],
    [{ statusInOrganization: "Approved", securityAccounts: [createAccount(null)] }, true],
    [{ statusInOrganization: "Approved", securityAccounts: [createAccount("Manager")] }, false],
    [{ statusInOrganization: "Approved", securityAccounts: [createAccount("Administrator")] }, false],
    [
      { statusInOrganization: "Approved", securityAccounts: [createAccount("Customer", { isAdministrator: true })] },
      false,
    ],
    [{ statusInOrganization: "Approved", securityAccounts: [createAccount("Customer", { lockedState: true })] }, false],
    [{ statusInOrganization: "Invited" }, false],
    [{ statusInOrganization: "Rejected" }, false],
    [{ statusInOrganization: "Deleted" }, false],
    [{ statusInOrganization: undefined }, true],
    [{ statusInOrganization: undefined, status: "New" }, true],
    [{ statusInOrganization: undefined, status: "Invited" }, false],
  ])("offers login on behalf of a member %j: %s", (overrides, expectedCanLoginOnBehalf) => {
    // Arrange
    mocks.contacts.value = [createContact(overrides)];

    // Act
    const wrapper = mountPage();

    // Assert
    const menu = wrapper.findComponent(mocks.MembersDropdownMenu);
    expect(menu.props("canLoginOnBehalf")).toBe(expectedCanLoginOnBehalf);
  });
});
