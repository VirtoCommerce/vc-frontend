<template>
  <VcWidget class="company-logo-editor" size="lg">
    <div class="company-logo-editor__body">
      <div class="company-logo-editor__info">
        <VcLabel>
          {{ $t("pages.company.info.labels.company_logo") }}
        </VcLabel>

        <div v-if="!fileOptions.unavailable" class="company-logo-editor__requirements">
          {{ fileRequirements(fileOptions.allowedExtensions, fileOptions.maxFileSize, fileOptions.maxFileCount) }}
        </div>
      </div>

      <VcFilePicker
        :disabled="isSaving || isUploading || loading || fileOptions.unavailable"
        :files="files"
        class="company-logo-editor__picker"
        v-bind="fileOptions"
        @add-files="onAddFiles"
      >
        <template v-if="newLogoUrl" #custom="{ openFilePicker }">
          <div class="company-logo-editor__logo">
            <div class="company-logo-editor__preview">
              <VcImage
                :alt="$t('pages.company.info.labels.company_logo')"
                :src="newLogoUrl"
                class="company-logo-editor__image"
              />
            </div>

            <VcButton
              icon="edit"
              :aria-label="$t('common.buttons.edit')"
              :loading="isUploading || loading"
              @click="openFilePicker"
            />

            <VcButton
              v-if="whiteLabelingLogoUrl !== newLogoUrl"
              icon="save-v2"
              :aria-label="$t('pages.company.info.buttons.save_logo')"
              class="company-logo-editor__action"
              :loading="isSaving || loading"
              @click="saveLogo"
            />

            <VcButton
              v-else
              icon="delete-thin"
              :aria-label="$t('common.buttons.delete')"
              class="company-logo-editor__action"
              :disabled="!isOrganizationLogoUploaded"
              :loading="isSaving || loading"
              @click="openDeleteLogoModal"
            />
          </div>
        </template>

        <VcButton v-if="!newLogoUrl" color="secondary" size="xs" tag="span">
          {{ $t("ui_kit.file_uploader.browse") }}
        </VcButton>
      </VcFilePicker>
    </div>

    <div class="company-logo-editor__alert">
      <VcAlert v-if="hasFailedFiles" color="danger" variant="soft" size="sm" icon role="alert">
        {{ files[0].errorMessage }}
      </VcAlert>

      <VcAlert v-else-if="fileOptions.unavailable" color="warning" variant="soft" size="sm" icon>
        {{ $t("ui_kit.file_uploader.errors.unavailable") }}
      </VcAlert>
    </div>
  </VcWidget>
</template>

<script setup lang="ts">
import { computed, ref, watchEffect } from "vue";
import { useI18n } from "vue-i18n";
import { useWhiteLabeling } from "@/core/composables";
import { useFiles } from "@/shared/files";
import { useModal } from "@/shared/modal";
import { useNotifications } from "@/shared/notification";
import { VcConfirmationModal } from "@/ui-kit/components";
import { fileRequirements, isUploadingFile } from "@/ui-kit/utilities";
import { useOrganizationLogo } from "../composables/useOrganizationLogo";

interface IProps {
  /** Must be the current organization: the logo shown is always the current one's. */
  organizationId: string;
  /** The organization is being loaded. */
  loading?: boolean;
}

const props = defineProps<IProps>();

const DEFAULT_COMPANY_FILES_SCOPE = "organization-logos";

const { t } = useI18n();
const {
  files,
  uploadedFiles,
  addFiles,
  validateFiles,
  uploadFiles,
  removeFiles,
  fetchOptions: fetchFileOptions,
  options: fileOptions,
  hasFailedFiles,
} = useFiles(DEFAULT_COMPANY_FILES_SCOPE);
const { whiteLabelingLogoUrl, fetchWhiteLabelingSettings, isOrganizationLogoUploaded } = useWhiteLabeling();
const newLogoUrl = ref(isOrganizationLogoUploaded.value ? whiteLabelingLogoUrl.value : "");
const { loading: isSaving, updateLogo } = useOrganizationLogo();
const { openModal, closeModal } = useModal();
const notifications = useNotifications();

const isUploading = computed(() => files.value.some(isUploadingFile));

async function saveLogo(): Promise<void> {
  await updateLogo(props.organizationId, newLogoUrl.value);
  await fetchWhiteLabelingSettings();

  notifications.success({
    text: t("common.messages.logo_changed"),
    duration: 10000,
    single: true,
  });

  files.value.length = 0;
}

function openDeleteLogoModal() {
  openModal({
    component: VcConfirmationModal,
    props: {
      variant: "danger",
      icon: "delete-2",
      title: t("shared.company.delete_logo_modal.title"),
      text: t("shared.company.delete_logo_modal.message"),
      onConfirm() {
        void deleteLogo();
        closeModal();
      },
    },
  });
}

async function onAddFiles(items: INewFile[]) {
  files.value.length = 0;
  addFiles(items);
  validateFiles();
  await uploadFiles();
  newLogoUrl.value = uploadedFiles.value[0]?.url ?? newLogoUrl.value;
}

async function deleteLogo() {
  void removeFiles(files.value);
  await updateLogo(props.organizationId, "");
  await fetchWhiteLabelingSettings();

  notifications.warning({
    text: t("common.messages.logo_deleted"),
    duration: 10000,
    single: true,
  });

  files.value.length = 0;
  newLogoUrl.value = "";
}

watchEffect(async () => {
  await fetchFileOptions();
  fileOptions.value.maxFileCount = 1;
});
</script>

<style lang="scss">
.company-logo-editor {
  &__body {
    @apply flex flex-col gap-4;

    @media (width >= theme("screens.xs")) {
      @apply flex-row;
    }
  }

  &__info {
    @apply grow;
  }

  &__requirements {
    @apply mt-2 text-xxs text-neutral;
  }

  &__picker {
    @media (width >= theme("screens.xs")) {
      @apply w-6/12 flex-none;
    }
  }

  &__logo {
    @apply flex items-center gap-3;
  }

  &__preview {
    @apply flex h-17 grow items-center justify-center rounded-[--vc-radius] border p-2;

    @media (width >= theme("screens.xs")) {
      @apply max-w-56;
    }
  }

  &__image {
    @apply max-h-full max-w-full;
  }

  &__action {
    @apply flex-none;
  }

  &__alert {
    @apply mt-1.5 empty:hidden;
  }
}
</style>
