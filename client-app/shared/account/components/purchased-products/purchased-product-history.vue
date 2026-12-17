<template>
  <section class="purchased-product-history" :aria-labelledby="titleId" :aria-busy="loading">
    <h3 :id="titleId" class="purchased-product-history__title">
      {{ $t("pages.account.orders.by_item.history_title") }}
    </h3>

    <p v-if="error" class="purchased-product-history__error" role="alert">
      {{ $t("pages.account.orders.by_item.history_load_error") }}
    </p>

    <template v-else>
      <div class="purchased-product-history__table">
        <div class="purchased-product-history__head" aria-hidden="true">
          <span>{{ $t("pages.account.orders.quick_list.order_label") }}</span>

          <span>{{ $t("pages.account.orders.date_label") }}</span>

          <span class="purchased-product-history__end">{{ $t("pages.account.orders.by_item.quantity_label") }}</span>

          <span class="purchased-product-history__end">{{ $t("pages.account.orders.by_item.price_label") }}</span>

          <span>{{ $t("pages.account.orders.status_label") }}</span>
        </div>

        <ul class="purchased-product-history__orders">
          <li
            v-for="(order, index) in orders"
            :key="`${order.orderId}-${index}`"
            class="purchased-product-history__order"
            :class="{ 'purchased-product-history__order--cancelled': order.isCancelled }"
          >
            <VcLink
              class="purchased-product-history__number"
              :to="{ name: ROUTES.ORDER_DETAILS.NAME, params: { orderId: order.orderId } }"
            >
              {{ order.orderNumber }}
            </VcLink>

            <span class="purchased-product-history__date">{{ $d(order.orderDate, "short") }}</span>

            <span class="purchased-product-history__end">
              {{ $t("pages.account.orders.quick_list.quantity", { quantity: $n(order.quantity) }) }}
            </span>

            <span class="purchased-product-history__end">
              <VcPriceDisplay v-if="order.showPlacedPrice" :value="order.placedPrice" />
            </span>

            <OrderStatus
              class="purchased-product-history__status"
              :status="order.status ?? undefined"
              :display-value="order.statusDisplayValue ?? undefined"
            />
          </li>
        </ul>

        <VcLoaderOverlay :visible="loading" />
      </div>

      <VcButton
        v-if="orders.length"
        class="purchased-product-history__show-orders"
        size="xs"
        color="secondary"
        variant="ghost"
        append-icon="arrow-right"
        @click="emit('showOrders')"
      >
        {{ $t("pages.account.orders.by_item.show_orders", ordersCount) }}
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
import { ROUTES } from "@/router/routes/constants";
import { useComponentId } from "@/ui-kit/composables";
import OrderStatus from "../order-status.vue";
import type { OrderScopeType } from "../../types";

interface IEmits {
  (event: "showOrders"): void;
}

interface IProps {
  productId: string;
  orderScope: OrderScopeType;
}

const emit = defineEmits<IEmits>();

const props = defineProps<IProps>();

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

// The history lists order lines, so an order with the product on two lines appears twice.
const ordersCount = computed(() => new Set(orders.value.map((order) => order.orderId)).size);
</script>

<style lang="scss">
.purchased-product-history {
  --columns: minmax(0, 1fr) 7rem 4rem 7rem 8rem;

  @apply flex flex-col items-start gap-2 rounded-[--vc-radius] bg-neutral-50 p-3;

  &__title {
    @apply text-sm font-bold;
  }

  &__error {
    @apply text-sm text-danger-700;
  }

  &__table {
    @apply relative w-full min-h-12 @container;
  }

  &__head {
    @apply hidden pb-1 text-xs text-neutral-600;

    grid-template-columns: var(--columns);

    @container (width >= theme("containers.xl")) {
      @apply grid gap-x-3;
    }
  }

  &__end {
    @apply text-end;
  }

  &__orders {
    @apply flex flex-col;
  }

  &__order {
    @apply grid items-center gap-x-3 gap-y-1 border-t border-neutral-200 py-2 text-sm;

    grid-template-columns: minmax(0, 1fr) auto;

    @container (width >= theme("containers.xl")) {
      grid-template-columns: var(--columns);
    }

    &--cancelled {
      @apply text-neutral-600;
    }
  }

  &__number {
    @apply truncate font-bold;
  }

  &__date {
    @apply text-neutral-600;
  }

  &__status {
    @apply justify-self-start;
  }
}
</style>
