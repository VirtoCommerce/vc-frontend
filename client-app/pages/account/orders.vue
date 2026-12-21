<template>
  <div class="orders-page">
    <div class="orders-page__header">
      <VcTypography ref="title" tag="h1" tabindex="-1">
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
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { usePageHead } from "@/core/composables";
import { Orders, OrdersViewSwitch, PurchasedProducts, useUser } from "@/shared/account";
import type { OrdersViewType } from "@/shared/account/types";
import type { VcTypography } from "@/ui-kit/components";

const { t } = useI18n();
const { user } = useUser();

usePageHead({ title: computed(() => t("pages.account.orders.meta.title")) });

const view = useLocalStorage<OrdersViewType>(`orders-view-${user.value.id}`, "orders");

const ordersKeyword = ref("");
const title = useTemplateRef<InstanceType<typeof VcTypography>>("title");

// The button that asked for the orders goes away with the items view: focus moves to the page heading instead.
async function showOrders(keyword: string): Promise<void> {
  ordersKeyword.value = keyword;
  view.value = "orders";
  await nextTick();
  title.value?.$el.focus();
}

// The product search is a one-off: back on the items view, the orders view starts without it again.
watch(view, (value) => {
  if (value === "items") {
    ordersKeyword.value = "";
  }
});
</script>
