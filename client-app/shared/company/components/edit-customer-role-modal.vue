<template>
  <VcModal :title="$t('common.titles.change_role')" dividers class="edit-customer-role-modal">
    <VcAlert
      v-if="!roles.length && !loading"
      color="warning"
      size="sm"
      variant="solid-light"
      class="edit-customer-role-modal__alert"
    >
      {{ $t("common.messages.no_company_roles_available") }}
    </VcAlert>

    <div class="edit-customer-role-modal__roles">
      <div v-for="role in roles" :key="role.id" class="edit-customer-role-modal__role">
        <div class="edit-customer-role-modal__radio">
          <VcRadioButton v-model="selectedRoleId" :value="role.id" />
        </div>

        <div class="edit-customer-role-modal__info">
          <b>{{ role.name }}</b>

          <div v-if="role.description">
            {{ role.description }}
          </div>
        </div>
      </div>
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

  &__role {
    @apply flex items-start gap-2;
  }

  &__radio {
    @apply pt-0.5;
  }

  &__info {
    @apply grow;
  }

  &__save {
    @apply ms-auto;
  }
}
</style>
