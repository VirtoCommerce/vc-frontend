<template>
  <VcRadioButton v-model="model" :name="name" :value="role.id" class="customer-role-option">
    <span class="customer-role-option__info">
      <b>{{ role.name }}</b>

      <span v-if="role.description" class="customer-role-option__description">
        {{ role.description }}
      </span>
    </span>
  </VcRadioButton>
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
  // With the negative margin below: centers the 20px radio on the 24px first line.
  @apply pt-0.5;

  &__info {
    @apply -mt-0.5 block leading-normal;
  }

  &__description {
    @apply block;
  }
}
</style>
