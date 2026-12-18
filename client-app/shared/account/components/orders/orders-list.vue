<template>
  <div class="orders-list" :aria-busy="loading">
    <div class="orders-list__head">
      <div
        v-for="column in SORT_COLUMNS"
        :key="column.id"
        class="orders-list__head-cell"
        :class="{ 'orders-list__head-cell--end': column.id === 'total' }"
      >
        <VcButton
          size="xs"
          color="secondary"
          variant="ghost"
          :append-icon="getSortIcon(column.id)"
          :aria-label="getSortLabel(column)"
          :data-test-id="`orders-sort-${column.id}-button`"
          @click="emit('sort', { column: column.id, direction: getNextSortDirection(column.id) })"
        >
          {{ $t(column.label) }}
        </VcButton>
      </div>
    </div>

    <div class="orders-list__rows">
      <OrdersListRow
        v-for="order in orders"
        :key="order.id"
        :order="order"
        :order-scope="orderScope"
        :keyword="keyword"
        :mobile="mobile"
      />

      <VcLoaderOverlay :visible="loading" />
    </div>

    <div v-if="isPageLimitReached" class="orders-list__page-limit">
      {{ $t("ui_kit.reach_limit.page_limit_filters") }}
    </div>

    <div v-if="shownPages > 1" class="orders-list__pagination">
      <VcPagination :page="page" :pages="shownPages" @update:page="emit('pageChanged', $event)" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TABLE_PAGE_LIMIT } from "@/ui-kit/constants";
import OrdersListRow from "./orders-list-row.vue";
import type { OrderScopeType } from "../../types";
import type { CustomerOrderType } from "@/core/api/graphql/types";
import type { ISortInfo, SortDirectionType } from "@/core/types";

interface IEmits {
  (event: "sort", sort: ISortInfo): void;
  (event: "pageChanged", page: number): void;
}

interface IProps {
  orders: CustomerOrderType[];
  orderScope: OrderScopeType;
  loading?: boolean;
  sort?: ISortInfo;
  page: number;
  pages: number;
  keyword?: string;
  /** Phones and touch screens: turns the rows' hover quick view off. */
  mobile?: boolean;
}

const emit = defineEmits<IEmits>();

const props = defineProps<IProps>();

const SORT_COLUMNS = [
  { id: "number", label: "pages.account.orders.quick_list.order_label" },
  { id: "createdDate", label: "pages.account.orders.date_label" },
  { id: "total", label: "pages.account.orders.total_label" },
] as const;

const { t } = useI18n();

const shownPages = computed(() => Math.min(props.pages, TABLE_PAGE_LIMIT));
const isPageLimitReached = computed(() => props.pages > TABLE_PAGE_LIMIT && props.page >= TABLE_PAGE_LIMIT);

function getSortIcon(columnId: string): string | undefined {
  if (props.sort?.column !== columnId) {
    return undefined;
  }

  return props.sort.direction === "asc" ? "chevron-up" : "chevron-down";
}

function getSortLabel(column: (typeof SORT_COLUMNS)[number]): string | undefined {
  if (props.sort?.column !== column.id) {
    return undefined;
  }

  return t(
    props.sort.direction === "asc"
      ? "pages.account.orders.quick_list.sorted_ascending"
      : "pages.account.orders.quick_list.sorted_descending",
    { column: t(column.label) },
  );
}

function getNextSortDirection(columnId: string): SortDirectionType {
  if (props.sort?.column !== columnId) {
    return "desc";
  }

  return props.sort.direction === "desc" ? "asc" : "desc";
}
</script>

<style lang="scss">
.orders-list {
  // The header and each row are separate grids, so every track but the first is fixed to keep them aligned.
  --orders-list-columns: minmax(0, 1fr) 9rem 8rem 12rem;

  @apply @container;

  &__head {
    @apply hidden border-b border-neutral-200 px-5 py-2;

    grid-template-columns: var(--orders-list-columns);

    @container (width >= theme("containers.3xl")) {
      @apply grid items-center gap-x-5;
    }
  }

  &__head-cell {
    @apply flex min-w-0;

    &--end {
      @apply justify-end;
    }
  }

  &__rows {
    @apply relative min-h-24;
  }

  &__page-limit {
    @apply px-5 pt-6 text-center text-sm text-neutral-600;
  }

  &__pagination {
    @apply px-4 py-6;

    @container (width >= theme("containers.3xl")) {
      @apply px-5 pb-5;
    }
  }
}
</style>
