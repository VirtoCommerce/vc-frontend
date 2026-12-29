<template>
  <div class="info">
    <VcTypography tag="h1">
      {{ $t("pages.company.info.title") }}
    </VcTypography>

    <div class="info__content">
      <div class="info__details">
        <CompanyNameEditor
          class="info__name"
          :organization-id="organizationId"
          :name="organization?.name"
          :editable="canEditOrganization"
          :loading="loadingUser"
        />

        <CompanyLogoEditor
          v-if="canEditOrganization"
          class="info__logo"
          :organization-id="organizationId"
          :disabled="loadingUser"
        />
      </div>

      <ExtensionPointList :category="EXTENSION_CATEGORIES.companyInfo" />

      <CompanyAddresses :organization-id="organizationId" :editable="canEditOrganization" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { usePageHead } from "@/core/composables";
import { XApiPermissions } from "@/core/enums";
import { useUser } from "@/shared/account";
import { EXTENSION_CATEGORIES } from "@/shared/common/constants/extensionPointsNames";
import { CompanyAddresses, CompanyLogoEditor, CompanyNameEditor } from "@/shared/company";

const { t } = useI18n();

usePageHead({
  title: t("pages.company.info.meta.title"),
});

const { loading: loadingUser, organization, checkPermissions } = useUser();

// Only members of an organization can open the page, but the organization is gone when the session expires.
const organizationId = computed(() => organization.value?.id ?? "");
const canEditOrganization = computed(() => checkPermissions(XApiPermissions.CanEditOrganization));
</script>

<style lang="scss">
.info {
  &__content {
    @apply space-y-5;
  }

  &__details {
    @apply flex flex-col gap-5;

    @media (width >= theme("screens.lg")) {
      @apply flex-row;
    }
  }

  &__name {
    @apply grow;
  }

  &__logo {
    @media (width >= theme("screens.lg")) {
      @apply w-7/12;
    }
  }
}
</style>
