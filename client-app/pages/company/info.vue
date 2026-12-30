<template>
  <div class="info">
    <VcTypography tag="h1">
      {{ $t("pages.company.info.title") }}
    </VcTypography>

    <div v-if="organization" class="info__content">
      <div class="info__details">
        <CompanyNameEditor
          class="info__name"
          :organization-id="organization.id"
          :name="organization.name"
          :editable="canEditOrganization"
          :loading="loadingUser"
        />

        <CompanyLogoEditor
          v-if="canEditOrganization"
          class="info__logo"
          :organization-id="organization.id"
          :loading="loadingUser"
        />
      </div>

      <ExtensionPointList :category="EXTENSION_CATEGORIES.companyInfo" />

      <CompanyAddresses :organization-id="organization.id" :editable="canEditOrganization" />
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
import CompanyAddresses from "@/shared/company/components/company-addresses.vue";
import CompanyLogoEditor from "@/shared/company/components/company-logo-editor.vue";
import CompanyNameEditor from "@/shared/company/components/company-name-editor.vue";

const { t } = useI18n();

usePageHead({
  title: t("pages.company.info.meta.title"),
});

const { loading: loadingUser, organization, checkPermissions } = useUser();

const canEditOrganization = computed(() => checkPermissions(XApiPermissions.CanEditOrganization));
</script>

<style lang="scss">
.info {
  &__content {
    @apply flex flex-col gap-5;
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
