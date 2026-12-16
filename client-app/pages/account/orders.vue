<template>
  <div class="orders-page">
    <div class="orders-page__header">
      <VcTypography tag="h1">
        {{ $t("pages.account.orders.title") }}
      </VcTypography>

      <VcTabSwitchGroup
        v-model="view"
        class="orders-page__views"
        :aria-label="$t('pages.account.orders.by_item.view_label')"
      >
        <VcTabSwitch
          value="orders"
          icon="receipt-text"
          size="sm"
          :label="$t('pages.account.orders.by_item.view_orders')"
          data-test-id="orders-view-orders"
        />

        <VcTabSwitch
          value="items"
          icon="package"
          size="sm"
          :label="$t('pages.account.orders.by_item.view_items')"
          data-test-id="orders-view-items"
        />
      </VcTabSwitchGroup>
    </div>

    <Orders v-if="view === 'orders'" :initial-keyword="ordersKeyword" />

    <PurchasedProducts v-else @show-orders="showOrders" />
  </div>
</template>

<script setup lang="ts">
import { useLocalStorage } from "@vueuse/core";
import { ref } from "vue";
import { Orders, PurchasedProducts, useUser } from "@/shared/account";

type OrdersViewType = "orders" | "items";

const { user } = useUser();

const view = useLocalStorage<OrdersViewType>(`orders-view-${user.value.id}`, "orders");

// Opens the orders view on the orders that contain a product, through the orders' search by product.
const ordersKeyword = ref("");

function showOrders(keyword: string): void {
  ordersKeyword.value = keyword;
  view.value = "orders";
}
</script>

<style lang="scss">
.orders-page {
  &__header {
    @apply flex flex-wrap items-center justify-between gap-x-6 gap-y-3;
  }

  &__views {
    @apply mb-5;

    @media (width >= theme("screens.lg")) {
      @apply mb-0;
    }
  }
}
</style>
