<template>
  <div class="customer-role-option">
    <div class="customer-role-option__radio">
      <VcRadioButton v-model="model" :name="name" :value="role.id" :aria-label="role.name" />
    </div>

    <div class="customer-role-option__info">
      <b>{{ role.name }}</b>

      <div v-if="role.description">
        {{ role.description }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ExtendedRoleType } from "@/core/types";

interface IProps {
  role: ExtendedRoleType;
  /** Radio group name, shared by every option of one dialog. */
  name: string;
}

defineProps<IProps>();

const model = defineModel<string>();
</script>

<style lang="scss">
.customer-role-option {
  @apply flex items-start gap-2;

  &__radio {
    @apply pt-0.5;
  }

  &__info {
    @apply grow;
  }
}
</style>
