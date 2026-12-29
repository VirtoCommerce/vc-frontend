<template>
  <div class="orders-page">
    <div class="orders-page__header">
      <VcTypography ref="title" tag="h1" tabindex="-1">
        {{ $t("pages.account.orders.title") }}
      </VcTypography>
    </div>

    <Orders v-if="view === 'orders'" :initial-keyword="ordersKeyword">
      <template #view-switch>
        <OrdersViewSwitch ref="viewSwitch" v-model="view" />
      </template>
    </Orders>

    <PurchasedProducts v-else @show-orders="showOrders">
      <template #view-switch>
        <OrdersViewSwitch ref="viewSwitch" v-model="view" />
      </template>
    </PurchasedProducts>
  </div>
</template>

<script setup lang="ts">
import { useLocalStorage } from "@vueuse/core";
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";
import { usePageHead } from "@/core/composables";
import { ROUTES } from "@/router/routes/constants";
import { Orders, OrdersViewSwitch, PurchasedProducts, useUser } from "@/shared/account";
import { hasOrdersListQuery } from "@/shared/account/composables/useOrdersListQuery";
import type { OrdersViewType } from "@/shared/account/types";
import type { VcTypography } from "@/ui-kit/components";

const { t } = useI18n();
const { user } = useUser();
const route = useRoute();

usePageHead({ title: computed(() => t("pages.account.orders.meta.title")) });

// The last view is remembered for the next visit; another open tab does not switch this one.
const view = useLocalStorage<OrdersViewType>(`orders-view-${user.value.id}`, "orders", {
  listenToStorageChanges: false,
});

// A link with the orders list opens the orders, whichever view was the last one; Back can bring it to the open page.
watch(
  () => route.query,
  (query) => {
    if (route.name === ROUTES.ORDERS.NAME && hasOrdersListQuery(query)) {
      view.value = "orders";
    }
  },
  { immediate: true },
);

const ordersKeyword = ref("");
const title = useTemplateRef<InstanceType<typeof VcTypography>>("title");
const viewSwitch = useTemplateRef<InstanceType<typeof OrdersViewSwitch>>("viewSwitch");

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

// Each view brings its own switch, so the focused tab goes with the old view: the checked tab of the new switch takes the focus.
watch(view, async () => {
  const switchElement: HTMLElement | undefined = viewSwitch.value?.$el;

  if (!switchElement?.contains(document.activeElement)) {
    return;
  }

  await nextTick();

  // VcTabSwitch has no focus method: its checked tab is the radio button the group marks.
  (viewSwitch.value?.$el as HTMLElement | undefined)
    ?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')
    ?.focus();
});
</script>
