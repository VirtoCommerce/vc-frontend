<template>
  <VcButton
    ref="button"
    class="options-list-filters-button"
    variant="outline"
    color="secondary"
    size="sm"
    prepend-icon="filter"
    data-test-id="options-list-filters-button"
  >
    {{ $t("common.buttons.filters") }}

    <VcBadge v-if="count" size="sm" rounded color="info" data-test-id="options-list-filters-count">
      {{ count }}
    </VcBadge>
  </VcButton>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from "vue";
import type { VcButton } from "@/ui-kit/components";

interface IProps {
  /** Number of applied filters, shown in a badge. */
  count?: number;
}

defineProps<IProps>();

const button = useTemplateRef<InstanceType<typeof VcButton>>("button");

const el = computed(() => button.value?.el ?? null);

function focus(): void {
  button.value?.focus();
}

defineExpose({ focus, el });
</script>
