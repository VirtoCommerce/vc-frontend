import { shallowMount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { PlatformPermissions, XApiPermissions } from "@/core/enums";
import Members from "./members.vue";
import type { ExtendedContactType } from "@/shared/company";

const mocks = await vi.hoisted(async () => {
  const { defineComponent, ref } = await import("vue");

  return {
    checkPermissions: vi.fn<(permission: string) => boolean>(),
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
      checkPermissions: mocks.checkPermissions,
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

const { CanImpersonate } = PlatformPermissions;
const { CanEditOrganization } = XApiPermissions;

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
  it.each<[string[], Partial<ExtendedContactType>, boolean]>([
    [[CanEditOrganization, CanImpersonate], { statusInOrganization: "Approved" }, true],
    [[CanEditOrganization, CanImpersonate], { statusInOrganization: "Invited" }, false],
    [[CanEditOrganization], { statusInOrganization: "Approved" }, false],
  ])("offers login on behalf with permissions %j to a member %j: %s", (permissions, overrides, expectedCanLogin) => {
    // Arrange
    mocks.checkPermissions.mockImplementation((permission) => permissions.includes(permission));
    mocks.contacts.value = [createContact(overrides)];

    // Act
    const wrapper = mountPage();

    // Assert
    const menu = wrapper.findComponent(mocks.MembersDropdownMenu);
    expect(menu.props("canLoginOnBehalf")).toBe(expectedCanLogin);
  });
});
