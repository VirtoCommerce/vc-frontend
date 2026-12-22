<template>
  <VcTabSwitchGroup
    v-model="view"
    class="orders-view-switch"
    :aria-label="$t('pages.account.orders.by_item.view_label')"
  >
    <VcTabSwitch
      value="orders"
      icon="receipt-text"
      :label="$t('pages.account.orders.by_item.view_orders')"
      data-test-id="orders-view-orders-tab"
    />

    <VcTabSwitch
      value="items"
      icon="package"
      :label="$t('pages.account.orders.by_item.view_items')"
      data-test-id="orders-view-items-tab"
    />
  </VcTabSwitchGroup>
</template>

<script setup lang="ts">
import type { OrdersViewType } from "../../types";

const view = defineModel<OrdersViewType>({ required: true });
</script>
