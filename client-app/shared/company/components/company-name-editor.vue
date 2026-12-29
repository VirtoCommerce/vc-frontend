<template>
  <VcWidget class="company-name-editor" size="lg">
    <VcInput
      v-model="companyName"
      :disabled="!editable || isSaving || loading"
      :error="!!errors[0]"
      :message="errors[0]"
      :label="$t('pages.company.info.labels.company_name')"
      autocomplete="off"
      maxlength="64"
      name="organization-name"
    >
      <template v-if="editable" #append>
        <VcButton
          :disabled="!meta.valid || !meta.dirty"
          :loading="isSaving || loading"
          class="company-name-editor__save"
          icon="save-v2"
          :aria-label="$t('common.buttons.save')"
          @click="save"
        />
      </template>
    </VcInput>
  </VcWidget>
</template>

<script setup lang="ts">
import { toTypedSchema } from "@vee-validate/yup";
import { useField } from "vee-validate";
import { watch } from "vue";
import { string } from "yup";
import { useOrganization } from "../composables/useOrganization";

interface IProps {
  organizationId: string;
  name?: string;
  /** Lets the user change the name; without it the field is read-only and has no save button. */
  editable?: boolean;
  /** The organization is being loaded. */
  loading?: boolean;
}

const props = defineProps<IProps>();

const { loading: isSaving, updateOrganization } = useOrganization();

const {
  meta,
  errors,
  value: companyName,
  resetField,
} = useField<string>("organizationName", toTypedSchema(string().trim().required().max(64)));

async function save(): Promise<void> {
  if (!props.organizationId) {
    return;
  }

  await updateOrganization({
    id: props.organizationId,
    name: companyName.value.trim(),
  });
}

// The organization is gone when the session expires: the field keeps its text until the redirect.
watch(
  () => props.name,
  (name) => {
    if (name) {
      resetField({ value: name });
    }
  },
  { immediate: true },
);
</script>

<style lang="scss">
.company-name-editor {
  &__save {
    @apply flex-none;
  }
}
</style>
