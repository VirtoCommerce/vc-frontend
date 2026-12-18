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
    mobile-breakpoint="lg"
    @header-click="emit('sort', $event)"
    @page-changed="emit('pageChanged', $event)"
  >
    <template #mobile-item="{ item }">
      <OrdersListRow :order="item" :order-scope="orderScope" :keyword="keyword" mobile card />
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
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import OrdersListRow from "./orders-list-row.vue";
import type { OrderScopeType } from "../../types";
import type { CustomerOrderType } from "@/core/api/graphql/types";
import type { ISortInfo } from "@/core/types";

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
  /** True on touch screens: they have no hover to open the quick view. */
  mobile?: boolean;
}

const emit = defineEmits<IEmits>();

defineProps<IProps>();

const { t } = useI18n();

const columns = computed<VcTableColumnType[]>(() => [
  { id: "number", title: t("pages.account.orders.quick_list.order_label"), sortable: true },
  { id: "createdDate", title: t("pages.account.orders.date_label"), sortable: true, width: "10rem" },
  { id: "total", title: t("pages.account.orders.total_label"), sortable: true, align: "right", width: "10rem" },
  { id: "actions", width: "13rem", align: "right" },
]);
</script>
