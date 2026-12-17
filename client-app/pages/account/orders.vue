<template>
  <div class="orders-page">
    <div class="orders-page__header">
      <VcTypography tag="h1">
        {{ $t("pages.account.orders.title") }}
      </VcTypography>
    </div>

    <Orders v-if="view === 'orders'" :initial-keyword="ordersKeyword">
      <template #view-switch>
        <OrdersViewSwitch v-model="view" />
      </template>
    </Orders>

    <PurchasedProducts v-else @show-orders="showOrders">
      <template #view-switch>
        <OrdersViewSwitch v-model="view" />
      </template>
    </PurchasedProducts>
  </div>
</template>

<script setup lang="ts">
import { useLocalStorage } from "@vueuse/core";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { usePageHead } from "@/core/composables";
import { Orders, OrdersViewSwitch, PurchasedProducts, useUser } from "@/shared/account";
import type { OrdersViewType } from "@/shared/account/types";

const { t } = useI18n();
const { user } = useUser();

usePageHead({ title: computed(() => t("pages.account.orders.meta.title")) });

const view = useLocalStorage<OrdersViewType>(`orders-view-${user.value.id}`, "orders");

// Opens the orders view on the orders that contain a product, through the orders' search by product.
const ordersKeyword = ref("");

function showOrders(keyword: string): void {
  ordersKeyword.value = keyword;
  view.value = "orders";
}

// The product search is a one-off: back on the items view, the orders view starts without it again.
watch(view, (value) => {
  if (value === "items") {
    ordersKeyword.value = "";
  }
});
</script>
