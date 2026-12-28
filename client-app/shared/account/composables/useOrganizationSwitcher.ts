import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { useAuth, useErrorsTranslator } from "@/core/composables";
import { IdentityErrors } from "@/core/enums";
import { isLockoutError } from "@/core/utilities";
import { useUser } from "@/shared/account/composables/useUser";
import { useUserOrganizations } from "@/shared/account/composables/useUserOrganizations";
import type { IdentityErrorType } from "@/core/api/graphql/types";

export function useOrganizationSwitcher() {
  const { t } = useI18n();
  const { switchOrganization } = useUser();
  const { organizations } = useUserOrganizations();
  const { errors: authErrors } = useAuth();
  const { translate } = useErrorsTranslator<IdentityErrorType>("shared.account.sign_in_form.errors");

  const switchError = ref<string | null>(null);

  async function trySwitch(organizationId: string): Promise<boolean> {
    switchError.value = null;
    const organizationName = organizations.value.find(({ id }) => id === organizationId)?.name;
    const succeeded = await switchOrganization(organizationId);

    if (!succeeded && authErrors.value?.length) {
      const error = authErrors.value.find((e) => isLockoutError(e.code)) ?? authErrors.value[0];
      switchError.value = getErrorText(error, organizationName) ?? null;
    }

    return succeeded;
  }

  function getErrorText(error: IdentityErrorType, organizationName?: string): string | undefined {
    if (error.code === IdentityErrors.INVALID_ORGANIZATION_ID && organizationName) {
      return t("shared.layout.header.top_header.organization_switch_refused", { organizationName });
    }

    return translate(error);
  }

  return { switchError, trySwitch };
}
