<template>
  <div class="orders-sort">
    <VcSelect
      class="orders-sort__column"
      :model-value="sort.column"
      :items="sortableColumns"
      text-field="title"
      value-field="id"
      size="sm"
      :disabled="disabled"
      :aria-label="$t('common.buttons.sort_by')"
      test-id-dropdown="orders-sort-column-select"
      @change="changeColumn"
    />

    <VcButton
      class="orders-sort__direction"
      variant="outline"
      color="secondary"
      size="sm"
      :icon="sort.direction === 'asc' ? 'arrow-up' : 'arrow-down'"
      :disabled="disabled"
      :aria-label="$t(sort.direction === 'asc' ? 'common.labels.ascending' : 'common.labels.descending')"
      data-test-id="orders-sort-direction-button"
      @click="toggleDirection"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { ISortInfo } from "@/core/types";

interface IEmits {
  (event: "sort", sort: ISortInfo): void;
}

interface IProps {
  columns: VcTableColumnType[];
  sort: ISortInfo;
  disabled?: boolean;
}

const emit = defineEmits<IEmits>();

const props = defineProps<IProps>();

const sortableColumns = computed(() => props.columns.filter((column) => column.sortable));

function changeColumn(column?: string): void {
  if (column && column !== props.sort.column) {
    emit("sort", { column, direction: "desc" });
  }
}

function toggleDirection(): void {
  emit("sort", { column: props.sort.column, direction: props.sort.direction === "asc" ? "desc" : "asc" });
}
</script>

<style lang="scss">
.orders-sort {
  @apply flex items-center gap-2;

  &__column {
    @apply min-w-0 grow;

    @media (width >= theme("screens.sm")) {
      @apply w-52 grow-0;
    }
  }

  &__direction {
    @apply shrink-0;
  }
}
</style>
