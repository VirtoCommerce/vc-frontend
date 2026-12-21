<template>
  <section class="purchased-product-history" :aria-labelledby="titleId">
    <VcTypography :id="titleId" tag="h3" variant="h6" font-size="0.875rem" text-transform="none">
      {{ $t("pages.account.orders.by_item.history_title") }}
    </VcTypography>

    <VcAlert v-if="error" color="danger" size="sm" variant="soft" icon role="alert">
      {{ $t("pages.account.orders.by_item.history_load_error") }}
    </VcAlert>

    <template v-else>
      <VcTable
        class="purchased-product-history__table"
        :items="rows"
        :loading="loading"
        :skeleton-rows="2"
        :description="$t('pages.account.orders.by_item.history_title')"
        :row-class="getRowClass"
        mobile-breakpoint="md"
        hide-default-footer
        bordered
        mobile-bordered
      >
        <VcTableColumn
          id="orderNumber"
          v-slot="{ item }"
          :title="$t('pages.account.orders.quick_list.order_label')"
          row-header
        >
          <VcLink :to="getOrderRoute(item)" :target="linkTarget" :rel="linkRel">{{ item.orderNumber }}</VcLink>
        </VcTableColumn>

        <VcTableColumn id="orderDate" v-slot="{ item }" :title="$t('pages.account.orders.date_label')" width="8rem">
          {{ $d(item.orderDate, "short") }}
        </VcTableColumn>

        <VcTableColumn
          id="quantity"
          v-slot="{ item }"
          :title="$t('pages.account.orders.by_item.quantity_label')"
          align="right"
          width="6rem"
        >
          {{ $n(item.quantity) }}
        </VcTableColumn>

        <VcTableColumn
          id="price"
          v-slot="{ item }"
          :title="$t('pages.account.orders.by_item.price_label')"
          align="right"
          width="8rem"
        >
          <VcPriceDisplay v-if="item.showPlacedPrice" :value="item.placedPrice" />
        </VcTableColumn>

        <VcTableColumn id="status" v-slot="{ item }" :title="$t('pages.account.orders.status_label')" width="9rem">
          <OrderStatus
            :status="item.orderStatus ?? undefined"
            :display-value="item.orderStatusDisplayValue ?? undefined"
          />
        </VcTableColumn>

        <template #mobile-item="{ item }">
          <div
            class="purchased-product-history__card"
            :class="{ 'purchased-product-history__card--cancelled': item.isCancelled }"
          >
            <VcLink
              class="purchased-product-history__number"
              :to="getOrderRoute(item)"
              :target="linkTarget"
              :rel="linkRel"
            >
              {{ item.orderNumber }}
            </VcLink>

            <span class="purchased-product-history__quantity">
              {{ $t("pages.account.orders.quick_list.quantity", { quantity: $n(item.quantity) }) }}
            </span>

            <span class="purchased-product-history__date">{{ $d(item.orderDate, "short") }}</span>

            <VcPriceDisplay
              v-if="item.showPlacedPrice"
              class="purchased-product-history__price"
              :value="item.placedPrice"
            />

            <OrderStatus
              class="purchased-product-history__status"
              :status="item.orderStatus ?? undefined"
              :display-value="item.orderStatusDisplayValue ?? undefined"
            />
          </div>
        </template>
      </VcTable>

      <VcButton
        v-if="rows.length"
        class="purchased-product-history__show-orders"
        size="xs"
        color="secondary"
        variant="ghost"
        append-icon="arrow-right"
        @click="emit('showOrders')"
      >
        {{ $t("pages.account.orders.by_item.show_orders", { n: $n(ordersCount) }, ordersCount) }}
      </VcButton>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT } from "@/core/api/graphql/consts";
import {
  useGetOrganizationPurchasedProductOrdersQuery,
  useGetPurchasedProductOrdersQuery,
} from "@/core/api/graphql/orders";
import { useBrowserTarget } from "@/core/composables";
import { BrowserTargetType } from "@/core/enums";
import { ROUTES } from "@/router/routes/constants";
import { useComponentId } from "@/ui-kit/composables";
import OrderStatus from "../order-status.vue";
import type { OrderScopeType } from "../../types";
import type { PurchasedProductOrderFragment } from "@/core/api/graphql/types";
import type { RouteLocationRaw } from "vue-router";

interface IEmits {
  (event: "showOrders"): void;
}

interface IProps {
  productId: string;
  orderScope: OrderScopeType;
}

const emit = defineEmits<IEmits>();

const props = defineProps<IProps>();

const { browserTarget } = useBrowserTarget();

const titleId = useComponentId("purchased-product-history-title");

const privateQuery = useGetPurchasedProductOrdersQuery(
  () => props.productId,
  () => props.orderScope === "private",
  SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT,
);
const organizationQuery = useGetOrganizationPurchasedProductOrdersQuery(
  () => props.productId,
  () => props.orderScope === "organization",
  SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT,
);

const loading = computed(() => privateQuery.loading.value || organizationQuery.loading.value);
const error = computed(() =>
  props.orderScope === "organization" ? organizationQuery.error.value : privateQuery.error.value,
);

const orders = computed(() => {
  const connection =
    props.orderScope === "organization"
      ? organizationQuery.result.value?.organizationPurchasedProducts
      : privateQuery.result.value?.purchasedProducts;

  return connection?.items?.[0]?.orders ?? [];
});

// The history lists order lines, so an order with the product on two lines appears twice: the row key adds the index.
const rows = computed(() => orders.value.map((order, index) => ({ ...order, id: `${order.orderId}-${index}` })));

const ordersCount = computed(() => new Set(orders.value.map((order) => order.orderId)).size);

const linkTarget = computed(() => (browserTarget.value === BrowserTargetType.BLANK ? "_blank" : undefined));
const linkRel = computed(() => (browserTarget.value === BrowserTargetType.BLANK ? "noopener noreferrer" : undefined));

function getOrderRoute(order: PurchasedProductOrderFragment): RouteLocationRaw {
  return { name: ROUTES.ORDER_DETAILS.NAME, params: { orderId: order.orderId } };
}

function getRowClass(order: PurchasedProductOrderFragment): Record<string, boolean> {
  return { "purchased-product-history__row--cancelled": order.isCancelled };
}
</script>

<style lang="scss">
.purchased-product-history {
  @apply flex flex-col items-start gap-2;

  &__table {
    @apply w-full;
  }

  &__row {
    &--cancelled {
      @apply text-neutral-600;
    }
  }

  &__card {
    @apply grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-b border-neutral-200 px-3 py-2 text-sm;

    &:last-child {
      @apply border-b-0;
    }

    &--cancelled {
      @apply text-neutral-600;
    }
  }

  &__number {
    @apply truncate font-bold;
  }

  &__quantity,
  &__price {
    @apply text-end;
  }

  &__date {
    @apply text-neutral-600;
  }

  &__status {
    @apply justify-self-start;
  }
}
</style>
