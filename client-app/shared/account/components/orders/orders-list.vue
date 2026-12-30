<template>
  <VcTable
    class="orders-list"
    :columns="columns"
    :items="orders"
    :sort="sort"
    :pages="pages"
    :page="page"
    :loading="loading"
    :description="$t('pages.account.orders.meta.table_description')"
    mobile-breakpoint="xl"
    mobile-cards
    @header-click="emit('sort', $event)"
    @page-changed="emit('pageChanged', $event)"
  >
    <template #mobile-item="{ item }">
      <OrdersListCard :order="item" :order-scope="orderScope" :keyword="keyword" />
    </template>

    <template #mobile-skeleton>
      <ItemCardSkeleton :description-lines="2" value photos content-buttons meta status />
    </template>

    <template #desktop-item="{ item }">
      <OrdersListRow :order="item" :order-scope="orderScope" :keyword="keyword" :mobile="mobile" />
    </template>

    <template #page-limit-message>
      {{ $t("ui_kit.reach_limit.page_limit_filters") }}
    </template>
  </VcTable>
</template>

<script setup lang="ts">
import OrdersListCard from "./orders-list-card.vue";
import OrdersListRow from "./orders-list-row.vue";
import type { OrderScopeType } from "../../types";
import type { CustomerOrderType } from "@/core/api/graphql/types";
import type { ISortInfo } from "@/core/types";
import ItemCardSkeleton from "@/shared/common/components/item-card-skeleton.vue";

interface IEmits {
  (event: "sort", sort: ISortInfo): void;
  (event: "pageChanged", page: number): void;
}

interface IProps {
  columns: VcTableColumnType[];
  orders: CustomerOrderType[];
  orderScope: OrderScopeType;
  loading?: boolean;
  sort?: ISortInfo;
  page: number;
  pages: number;
  keyword?: string;
  /** True on touch screens: they have no hover to open the quick view. */
  mobile?: boolean;
}

const emit = defineEmits<IEmits>();

defineProps<IProps>();
</script>
