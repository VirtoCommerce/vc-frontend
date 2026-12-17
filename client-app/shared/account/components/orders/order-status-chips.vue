<template>
  <fieldset class="order-status-chips">
    <legend class="order-status-chips__legend">{{ $t("shared.account.orders_filter.status_label") }}</legend>

    <VcChip
      v-for="term in terms"
      :key="term.term"
      class="order-status-chips__chip"
      clickable
      rounded
      :color="isSelected(term.term) ? 'primary' : 'secondary'"
      :variant="isSelected(term.term) ? 'solid' : 'outline'"
      :data-test-id="`order-status-${toTestId(term.term)}-chip`"
      @click="$emit('toggle', term.term)"
    >
      {{ term.label || term.term }}

      <VcBadge
        class="order-status-chips__count"
        :color="isSelected(term.term) ? 'primary' : 'secondary'"
        variant="soft"
        size="sm"
        rounded
      >
        {{ $n(term.count) }}
      </VcBadge>

      <span v-if="isSelected(term.term)" class="order-status-chips__state">
        {{ $t("shared.account.order_status_chips.applied") }}
      </span>
    </VcChip>

    <slot name="append" />
  </fieldset>
</template>

<script setup lang="ts">
import type { FacetTermType } from "@/core/api/graphql/types";

interface IEmits {
  (event: "toggle", status: string): void;
}

interface IProps {
  terms: Pick<FacetTermType, "term" | "label" | "count">[];
  selected: string[];
}

defineEmits<IEmits>();

const props = defineProps<IProps>();

// Status codes come from the store settings and may hold capitals and spaces.
function toTestId(status: string): string {
  return status.trim().toLowerCase().replace(/\s+/g, "-");
}

function isSelected(status: string): boolean {
  return props.selected.includes(status);
}
</script>

<style lang="scss">
.order-status-chips {
  // Chips scroll sideways on phones instead of widening the page; a fieldset is as wide as its content unless min-w-0 lets it shrink.
  @apply -mx-4 mb-4 flex min-w-0 gap-2 overflow-x-auto px-4 pb-1;

  @media (width >= theme("screens.sm")) {
    @apply mx-0 flex-wrap overflow-visible px-0;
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

  // The chip colour alone shows the applied status; screen readers get it as text.
  &__state {
    @apply sr-only;
  }
}
</style>
