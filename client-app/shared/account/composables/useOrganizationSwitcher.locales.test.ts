import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { createI18n } from "@/i18n";
import { useOrganizationSwitcher } from "./useOrganizationSwitcher";
import type { IdentityErrorType } from "@/core/api/graphql/types";

const { authErrors, organizations, switchOrganization } = vi.hoisted(() => ({
  authErrors: { value: [] as IdentityErrorType[] },
  organizations: { value: [] as { id: string; name: string }[] },
  switchOrganization: vi.fn(),
}));

vi.mock("@/core/composables/useAuth", () => ({ useAuth: () => ({ errors: authErrors }) }));
vi.mock("@/shared/account/composables/useUser", () => ({ useUser: () => ({ switchOrganization }) }));

vi.mock("@/shared/account/composables/useUserOrganizations", () => ({
  useUserOrganizations: () => ({ organizations }),
}));

const localeFiles = import.meta.glob<{ default: Record<string, unknown> }>("../../../../locales/*.json", {
  eager: true,
});

const locales = Object.entries(localeFiles).map(([path, module]) => ({
  locale: path.slice(path.lastIndexOf("/") + 1, -".json".length),
  messages: module.default,
}));

const errorCodes = [
  "invalid_organization_id",
  "user_is_locked_in_organization",
  "user_invitation_pending_in_organization",
  "user_is_rejected_in_organization",
  "user_is_removed_from_organization",
];

const cases = locales.flatMap(({ locale, messages }) => errorCodes.map((code) => ({ locale, code, messages })));

function mountSwitcher(locale: string, messages: Record<string, unknown>): ReturnType<typeof useOrganizationSwitcher> {
  const i18n = createI18n(locale, "USD");
  i18n.global.setLocaleMessage(locale, messages);
  i18n.global.locale.value = locale;

  let switcher!: ReturnType<typeof useOrganizationSwitcher>;

  mount(
    defineComponent({
      setup() {
        switcher = useOrganizationSwitcher();
        return () => h("div");
      },
    }),
    { global: { plugins: [i18n] } },
  );

  return switcher;
}

describe("organization switch errors in every locale", () => {
  it.each(cases)("$locale shows its own text for $code", async ({ locale, code, messages }) => {
    // Arrange
    const organizationId = "org-b";
    const description = `Server text about '${organizationId}'`;
    authErrors.value = [{ code, description }];
    organizations.value = [];
    switchOrganization.mockResolvedValue(false);
    const { switchError, trySwitch } = mountSwitcher(locale, messages);

    // Act
    await trySwitch(organizationId);

    // Assert
    expect(switchError.value).toBeTruthy();
    expect(switchError.value).not.toContain(organizationId);
  });

  it.each(locales)("$locale names the organization that refuses the switch", async ({ locale, messages }) => {
    // Arrange
    const organizationId = "org-b";
    const organizationName = "Harbor Retail";
    authErrors.value = [{ code: "invalid_organization_id", description: `Server text about '${organizationId}'` }];
    organizations.value = [{ id: organizationId, name: organizationName }];
    switchOrganization.mockResolvedValue(false);
    const { switchError, trySwitch } = mountSwitcher(locale, messages);

    // Act
    await trySwitch(organizationId);

    // Assert
    expect(switchError.value).toContain(organizationName);
    expect(switchError.value).not.toContain(organizationId);
  });
});
