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
          data-test-id="orders-view-orders-tab"
        />

        <VcTabSwitch
          value="items"
          icon="package"
          size="sm"
          :label="$t('pages.account.orders.by_item.view_items')"
          data-test-id="orders-view-items-tab"
        />
      </VcTabSwitchGroup>
    </div>

    <Orders v-if="view === 'orders'" :initial-keyword="ordersKeyword" />

    <PurchasedProducts v-else @show-orders="showOrders" />
  </div>
</template>

<script setup lang="ts">
import { useLocalStorage } from "@vueuse/core";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { usePageHead } from "@/core/composables";
import { Orders, PurchasedProducts, useUser } from "@/shared/account";

type OrdersViewType = "orders" | "items";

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

<style lang="scss">
.orders-page {
  &__header {
    @apply flex flex-wrap items-center justify-between gap-x-6 gap-y-3;
  }
}
</style>
