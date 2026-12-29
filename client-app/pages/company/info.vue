<template>
  <div>
    <VcTypography tag="h1">
      {{ $t("pages.company.info.title") }}
    </VcTypography>

    <div class="space-y-5">
      <div class="flex flex-col gap-5 lg:flex-row">
        <CompanyNameEditor
          class="grow"
          :organization-id="organizationId"
          :name="organization?.name"
          :editable="canEditOrganization"
          :loading="loadingUser"
        />

        <CompanyLogoEditor
          v-if="canEditOrganization"
          class="lg:w-7/12"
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
