<template>
  <VcModal :title="$t('common.titles.change_role')" dividers class="edit-customer-role-modal">
    <VcAlert
      v-if="!roles.length && !loading"
      color="warning"
      size="sm"
      variant="soft"
      class="edit-customer-role-modal__alert"
    >
      {{ $t("common.messages.no_company_roles_available") }}
    </VcAlert>

    <div class="edit-customer-role-modal__roles">
      <CustomerRoleOption
        v-for="role in roles"
        :key="role.id"
        v-model="selectedRoleId"
        :role="role"
        :name="radioGroupName"
      />
    </div>

    <template #actions="{ close }">
      <VcButton :disabled="loading" color="secondary" variant="outline" @click="close">
        {{ $t("common.buttons.cancel") }}
      </VcButton>

      <VcButton
        :disabled="selectedRoleId === currentRoleId"
        :loading="loading"
        class="edit-customer-role-modal__save"
        @click="$emit('confirm', selectedRoleId)"
      >
        {{ $t("common.buttons.save") }}
      </VcButton>
    </template>
  </VcModal>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useComponentId } from "@/ui-kit/composables";
import CustomerRoleOption from "./customer-role-option.vue";
import type { ExtendedRoleType } from "@/core/types";

interface IEmits {
  (event: "confirm", value: string): void;
}

defineEmits<IEmits>();

const props = defineProps<IProps>();

interface IProps {
  currentRoleId: string;
  roles: ExtendedRoleType[];
  loading: boolean;
}

const radioGroupName = useComponentId("edit-customer-role");

const _selectedRoleId = ref<string>();
const selectedRoleId = computed({
  get: () => _selectedRoleId.value ?? props.currentRoleId,
  set: (value) => (_selectedRoleId.value = value),
});
</script>

<style lang="scss">
.edit-customer-role-modal {
  &__alert {
    @apply mb-4;
  }

  &__roles {
    @apply space-y-4;
  }

  &__save {
    @apply ms-auto;
  }
}
</style>
