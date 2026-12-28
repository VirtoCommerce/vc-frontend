<template>
  <VcTooltip class="order-status">
    <template #trigger>
      <VcChip
        :variant="orderStatus?.variant"
        :color="orderStatus?.color || defaultColor"
        :truncate="truncate"
        :nowrap="nowrap"
        size="sm"
        rounded
      >
        <VcIcon v-if="icon ?? orderStatus?.icon" variant="solid" :name="icon ?? orderStatus?.icon" />

        <span>{{ displayValue || status }}</span>
      </VcChip>
    </template>

    <template #content>
      {{ displayValue || status }}
    </template>
  </VcTooltip>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useThemeContext } from "@/core/composables";
import type { IOrderStatus } from "@/core/types";

interface IProps {
  status?: string;
  displayValue?: string;
  icon?: string;
  truncate?: boolean;
  /** Matters only without `truncate`: when off, a long status wraps. */
  nowrap?: boolean;
}

const props = withDefaults(defineProps<IProps>(), {
  truncate: true,
  nowrap: true,
});

const { themeContext } = useThemeContext();

const defaultColor = "neutral";

const statusMap = computed(() => {
  const map = new Map<string, IOrderStatus>();

  themeContext.value?.settings?.orders_statuses?.forEach((status) => {
    map.set(String(status.code).toLowerCase(), status);
  });

  return map;
});

const orderStatus = computed(() => statusMap.value.get(String(props.status).toLowerCase()));
</script>

<style lang="scss">
.order-status {
  @apply min-w-0 max-w-full;
}
</style>
