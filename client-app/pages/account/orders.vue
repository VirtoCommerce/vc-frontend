<template>
  <div class="orders-page">
    <div class="orders-page__header">
      <VcTypography ref="title" tag="h1" tabindex="-1">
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
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { usePageHead } from "@/core/composables";
import { Orders, PurchasedProducts, useUser } from "@/shared/account";
import type { VcTypography } from "@/ui-kit/components";

type OrdersViewType = "orders" | "items";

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

<style lang="scss">
.orders-page {
  &__header {
    @apply flex flex-wrap items-center justify-between gap-x-6 gap-y-3;
  }
}
</style>
