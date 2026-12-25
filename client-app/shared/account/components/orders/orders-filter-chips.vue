<template>
  <VcScrollbar class="orders-filter-chips" tag="fieldset" horizontal no-bar>
    <legend class="orders-filter-chips__legend">{{ legend }}</legend>

    <VcChip
      v-for="item in items"
      :key="item.value"
      class="orders-filter-chips__chip"
      clickable
      rounded
      :color="isSelected(item.value) ? 'primary' : 'secondary'"
      :variant="isSelected(item.value) ? 'solid' : 'outline'"
      :data-test-id="`${testIdPrefix}-${toTestId(item.value)}-chip`"
      @click="$emit('toggle', item.value)"
    >
      {{ item.label }}

      <VcBadge
        class="orders-filter-chips__count"
        :color="isSelected(item.value) ? 'primary' : 'secondary'"
        variant="soft"
        size="sm"
        rounded
      >
        {{ $n(item.count) }}
      </VcBadge>

      <span v-if="isSelected(item.value)" class="orders-filter-chips__state">
        {{ $t("shared.account.orders_filter_chips.applied") }}
      </span>
    </VcChip>

    <slot name="append" />
  </VcScrollbar>
</template>

<script setup lang="ts">
import type { OrdersFilterChipType } from "../../types";

interface IEmits {
  (event: "toggle", value: string): void;
}

interface IProps {
  items: OrdersFilterChipType[];
  selected: string[];
  legend: string;
  /** Start of each chip's `data-test-id`: `<prefix>-<value>-chip`. */
  testIdPrefix: string;
}

defineEmits<IEmits>();

const props = defineProps<IProps>();

// Values such as status codes come from the store settings and may hold capitals and spaces.
function toTestId(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, "-");
}

function isSelected(value: string): boolean {
  return props.selected.includes(value);
}
</script>

<style lang="scss">
.orders-filter-chips {
  // Chips scroll sideways on phones instead of widening the page; a fieldset is as wide as its content unless min-w-0 lets it shrink.
  @apply -mx-4 mb-4 flex min-w-0 gap-2 px-4 py-1;

  @media (width >= theme("screens.sm")) {
    // The padding keeps the first chip's focus ring inside the scroll area.
    @apply -mx-1 flex-wrap px-1;
  }

  &__legend {
    @apply sr-only;
  }

  &__chip {
    @apply shrink-0;
  }

  &__count {
    @apply ms-1.5;
  }

  // The chip colour alone shows the applied filter; screen readers get it as text.
  &__state {
    @apply sr-only;
  }
}
</style>
