<template>
  <div class="orders-list" :aria-busy="loading">
    <div v-if="!mobile" class="orders-list__head">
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
      {{ $t("ui_kit.reach_limit.page_limit") }}
    </div>

    <div v-if="shownPages > 1" class="orders-list__pagination">
      <VcPagination :page="page" :pages="shownPages" @update:page="emit('pageChanged', $event)" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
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
  mobile?: boolean;
}

const emit = defineEmits<IEmits>();

const props = defineProps<IProps>();

const SORT_COLUMNS = [
  { id: "number", label: "pages.account.orders.quick_list.order_label" },
  { id: "createdDate", label: "pages.account.orders.date_label" },
  { id: "total", label: "pages.account.orders.total_label" },
] as const;

const shownPages = computed(() => Math.min(props.pages, TABLE_PAGE_LIMIT));
const isPageLimitReached = computed(() => props.pages > TABLE_PAGE_LIMIT && props.page >= TABLE_PAGE_LIMIT);

function getSortIcon(columnId: string): string | undefined {
  if (props.sort?.column !== columnId) {
    return undefined;
  }

  return props.sort.direction === "asc" ? "chevron-up" : "chevron-down";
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
  &__head {
    @apply grid items-center gap-x-5 border-b border-neutral-200 px-5 py-2;

    grid-template-columns: minmax(0, 1fr) 9rem 8rem 2rem;
  }

  &__head-cell {
    @apply -ms-2 flex min-w-0;

    &--end {
      @apply -me-2 ms-0 justify-end;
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

    @media (width >= theme("screens.md")) {
      @apply px-5 pb-5;
    }
  }
}
</style>
