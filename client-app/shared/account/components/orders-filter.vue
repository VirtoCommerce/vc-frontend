<template>
  <div class="orders-filter">
    <!-- The popover owns initial focus: it names the panel, while VcDialog autofocuses on mount
         and this panel remounts on every disabled cycle. -->
    <VcDialog dividers size="xs" :auto-focus="false">
      <VcDialogHeader @close="$emit('close')">
        {{ $t("shared.account.orders_filter.title") }}
      </VcDialogHeader>

      <VcDialogContent>
        <div class="orders-filter__content">
          <slot />
        </div>
      </VcDialogContent>

      <VcDialogFooter>
        <VcButton
          color="secondary"
          variant="outline"
          :disabled="isFilterEmpty && !isFilterDirty"
          @click="$emit('reset')"
        >
          {{ $t("shared.account.orders_filter.reset_button") }}
        </VcButton>

        <VcButton :disabled="!isFilterDirty || !isDateRangeValid" @click="$emit('apply')">
          {{ $t("shared.account.orders_filter.apply_button") }}
        </VcButton>
      </VcDialogFooter>
    </VcDialog>
  </div>
</template>

<script setup lang="ts">
import { useUserOrdersFilter } from "../composables/useUserOrdersFilter";

interface IEmits {
  (event: "apply"): void;
  (event: "reset"): void;
  (event: "close"): void;
}

interface IProps {
  isDateRangeValid?: boolean;
}

defineEmits<IEmits>();

withDefaults(defineProps<IProps>(), { isDateRangeValid: true });

const { isFilterEmpty, isFilterDirty } = useUserOrdersFilter();
</script>

<style lang="scss">
.orders-filter {
  @apply w-[27.5rem];

  &__content {
    @apply flex flex-col;
  }
}
</style>
