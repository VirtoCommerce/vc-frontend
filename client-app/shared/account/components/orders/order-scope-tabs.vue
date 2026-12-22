<template>
  <div class="order-scope-tabs">
    <VcTabSwitch
      class="order-scope-tabs__tab"
      :model-value="modelValue"
      value="organization"
      icon="case"
      :label="$t('common.buttons.all_orders')"
      @change="emit('update:modelValue', 'organization')"
    />

    <VcTabSwitch
      class="order-scope-tabs__tab"
      :model-value="modelValue"
      value="private"
      icon="user"
      :label="$t('common.buttons.my_orders')"
      @change="emit('update:modelValue', 'private')"
    />
  </div>
</template>

<script setup lang="ts">
import type { OrderScopeType } from "../../types";

interface IEmits {
  (event: "update:modelValue", value: OrderScopeType): void;
}

interface IProps {
  modelValue: OrderScopeType;
}

const emit = defineEmits<IEmits>();

defineProps<IProps>();
</script>

<style lang="scss">
.order-scope-tabs {
  @apply flex w-full gap-2;

  @media (width >= theme("screens.sm")) {
    @apply w-auto;
  }

  &__tab {
    @apply flex-1;

    @media (width >= theme("screens.sm")) {
      @apply flex-none;
    }
  }
}
</style>
