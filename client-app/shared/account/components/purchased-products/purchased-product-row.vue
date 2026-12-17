<template>
  <article class="purchased-product-row" :aria-labelledby="titleId">
    <div class="purchased-product-row__select">
      <VcCheckbox
        :model-value="selected"
        :disabled="!canReorder || !!cartItem || disabled"
        :aria-label="$t('pages.account.orders.by_item.select_item', { name: product.name })"
        :test-id="`purchased-product-${product.sku}-checkbox`"
        @change="emit('select', $event)"
      />
    </div>

    <div class="purchased-product-row__item">
      <router-link v-if="productRoute" :to="productRoute" class="purchased-product-row__photo-link" tabindex="-1">
        <OrderLinePhoto class="purchased-product-row__photo" :src="product.imageUrl ?? undefined" />
      </router-link>

      <OrderLinePhoto v-else class="purchased-product-row__photo" :src="product.imageUrl ?? undefined" />

      <div class="purchased-product-row__info">
        <VcLink
          v-if="productRoute"
          :id="titleId"
          class="purchased-product-row__name"
          :to="productRoute"
          :data-test-id="`purchased-product-${product.sku}-link`"
        >
          {{ product.name }}
        </VcLink>

        <span v-else :id="titleId" class="purchased-product-row__name">{{ product.name }}</span>

        <span class="purchased-product-row__meta">{{ meta }}</span>

        <InStock
          v-if="line?.product"
          class="purchased-product-row__stock"
          :is-in-stock="line.product.availabilityData.isInStock"
          :is-available="line.product.availabilityData.isAvailable"
          :quantity="line.product.availabilityData.availableQuantity"
          :is-digital="line.product.productType === ProductType.Digital"
        />
      </div>
    </div>

    <div class="purchased-product-row__ordered">
      <span class="purchased-product-row__ordered-count">{{ ordersAndUnits }}</span>

      <span class="purchased-product-row__last">
        <span class="purchased-product-row__label">{{ $t("pages.account.orders.by_item.last_ordered") }}</span>
        {{ $d(product.lastOrderedDate, "short") }}
      </span>
    </div>

    <div class="purchased-product-row__price">
      <VcPriceDisplay
        v-if="product.currentPrice"
        class="purchased-product-row__current"
        :value="product.currentPrice.actual"
      />

      <span v-if="priceChange" class="purchased-product-row__price-note">
        <VcBadge size="sm" variant="soft" rounded :color="priceChange === 'up' ? 'warning' : 'success'">
          <VcIcon :name="priceChange === 'up' ? 'arrow-up' : 'arrow-down'" />

          {{
            priceChange === "up"
              ? $t("pages.account.orders.reorder.price_up")
              : $t("pages.account.orders.reorder.price_down")
          }}
        </VcBadge>

        {{ $t("pages.account.orders.reorder.was_price", { price: product.lastPlacedPrice.formattedAmount }) }}
      </span>

      <span v-else-if="priceComparison === 'same'" class="purchased-product-row__price-note">
        {{ $t("pages.account.orders.by_item.same_price") }}
      </span>
    </div>

    <div ref="actions" class="purchased-product-row__actions">
      <VcButton
        v-if="isConfigurable && productRoute"
        class="purchased-product-row__reorder"
        size="sm"
        :min-width="ACTION_MIN_WIDTH"
        color="secondary"
        variant="outline"
        :to="productRoute"
        :title="$t('pages.account.orders.reorder.configurable')"
        :aria-label="$t('pages.account.orders.by_item.choose_options')"
        :aria-describedby="titleId"
      >
        {{ $t("pages.account.orders.by_item.choose_options") }}
      </VcButton>

      <QuantityControl
        v-else-if="cartItem && line?.product"
        class="purchased-product-row__quantity"
        mode="stepper"
        allow-zero
        :model-value="cartItem.quantity"
        :count-in-cart="cartItem.quantity"
        :name="product.productId"
        :min-quantity="line.minQuantity"
        :max-quantity="line.product.maxQuantity ?? undefined"
        :pack-size="line.packSize"
        :available-quantity="line.product.availabilityData.availableQuantity"
        :is-active="line.product.availabilityData.isActive"
        :is-available="line.product.availabilityData.isAvailable"
        :is-buyable="line.product.availabilityData.isBuyable"
        :is-in-stock="line.product.availabilityData.isInStock"
        :disabled="changeItemQuantityBatchedOverflowed"
        :timeout="DEFAULT_DEBOUNCE_IN_MS"
        :aria="{ 'aria-describedby': titleId }"
        :data-test-id="`purchased-product-${product.sku}-quantity-stepper`"
        @update:cart-item-quantity="changeCartQuantity"
      />

      <VcButton
        v-else
        class="purchased-product-row__reorder"
        size="sm"
        :min-width="ACTION_MIN_WIDTH"
        color="secondary"
        variant="outline"
        :disabled="!canReorder || disabled"
        :title="unavailableTitle"
        :aria-label="$t('pages.account.orders.reorder.button')"
        :aria-describedby="titleId"
        :data-test-id="`purchased-product-${product.sku}-reorder-button`"
        @click="requestReorder"
      >
        {{ $t("pages.account.orders.reorder.button") }}
      </VcButton>

      <VcButton
        size="sm"
        color="secondary"
        variant="ghost"
        :icon="expanded ? 'chevron-up' : 'chevron-down'"
        :aria-label="$t('pages.account.orders.by_item.history_toggle', { name: product.name })"
        :aria-expanded="expanded"
        :aria-controls="expanded ? historyId : undefined"
        :data-test-id="`purchased-product-${product.sku}-history-button`"
        @click="expanded = !expanded"
      />
    </div>

    <PurchasedProductHistory
      v-if="expanded"
      :id="historyId"
      class="purchased-product-row__history"
      :product-id="product.productId"
      :order-scope="orderScope"
      @show-orders="emit('showOrders')"
    />
  </article>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ProductType } from "@/core/enums";
import { getProductRoute } from "@/core/utilities";
import { DEFAULT_DEBOUNCE_IN_MS, useShortCart } from "@/shared/cart";
import { InStock } from "@/shared/catalog";
import { useComponentId } from "@/ui-kit/composables";
import OrderLinePhoto from "../orders/order-line-photo.vue";
import PurchasedProductHistory from "./purchased-product-history.vue";
import type { OrderScopeType } from "../../types";
import type { PurchasedProductFragment } from "@/core/api/graphql/types";
import type { ReorderLineType } from "@/core/utilities";
import QuantityControl from "@/shared/common/components/quantity-control.vue";

interface IEmits {
  (event: "select", value: boolean): void;
  (event: "reorder"): void;
  (event: "showOrders"): void;
}

type PriceComparisonType = "up" | "down" | "same";

interface IProps {
  product: PurchasedProductFragment;
  orderScope: OrderScopeType;
  /** Current limits and stock of the product; absent until they are loaded. */
  line?: ReorderLineType;
  selected?: boolean;
  disabled?: boolean;
}

const emit = defineEmits<IEmits>();

const props = defineProps<IProps>();

// The stepper's width, so the row keeps its size when Reorder turns into the stepper.
const ACTION_MIN_WIDTH = "8rem";

const { t, n } = useI18n();
const { cart, changeItemQuantityBatched, changeItemQuantityBatchedOverflowed } = useShortCart();

const titleId = useComponentId("purchased-product-row-title");
const historyId = useComponentId("purchased-product-row-history");

const expanded = ref(false);
const actionsElement = useTemplateRef<HTMLElement>("actions");
// Reorder and the stepper replace each other: focus moves to the new control only when this row caused the swap.
const isFocusPending = ref(false);

const productRoute = computed(() =>
  props.line?.product ? getProductRoute(props.product.productId, props.line.product.slug) : undefined,
);
const isConfigurable = computed(() => props.line?.unavailableReason === "configurable");
// Once the product is in the cart, the row edits that cart line instead of adding it again.
const cartItem = computed(() =>
  isConfigurable.value ? undefined : cart.value?.items.find((item) => item.productId === props.product.productId),
);
const canReorder = computed(() => !!props.line && !props.line.unavailableReason);

const unavailableTitle = computed(() =>
  props.line?.unavailableReason === "unavailable" ? t("common.messages.product_no_longer_available") : undefined,
);

const meta = computed(() =>
  [props.product.sku, props.product.brandName]
    .filter(Boolean)
    .join(t("pages.account.orders.quick_list.details_separator")),
);

const ordersAndUnits = computed(() =>
  t("pages.account.orders.quick_list.items_and_units", {
    items: t(
      "pages.account.orders.by_item.orders_count",
      { n: n(props.product.ordersCount) },
      props.product.ordersCount,
    ),
    units: t("pages.account.orders.quick_list.units", { n: n(props.product.quantity) }, props.product.quantity),
  }),
);

// Prices in different currencies are not compared: the last order may be in another currency than the store's current one.
const priceComparison = computed<PriceComparisonType | undefined>(() => {
  const current = props.product.currentPrice?.actual;
  const last = props.product.lastPlacedPrice;

  if (!props.product.showLastPlacedPrice || !current || current.currency.code !== last.currency.code) {
    return undefined;
  }

  if (current.amount === last.amount) {
    return "same";
  }

  if (!props.product.isPriceChanged) {
    return undefined;
  }

  return current.amount > last.amount ? "up" : "down";
});
const priceChange = computed(() => (priceComparison.value === "same" ? undefined : priceComparison.value));

function requestReorder(): void {
  isFocusPending.value = true;
  emit("reorder");
}

async function changeCartQuantity(quantity: number): Promise<void> {
  if (cartItem.value) {
    isFocusPending.value = quantity === 0;
    await changeItemQuantityBatched(cartItem.value.id, quantity);
  }
}

watch(
  () => !!cartItem.value,
  async () => {
    if (!isFocusPending.value) {
      return;
    }

    isFocusPending.value = false;
    await nextTick();
    (
      actionsElement.value?.querySelector<HTMLElement>("input:not(:disabled)") ??
      actionsElement.value?.querySelector<HTMLElement>("button:not(:disabled)")
    )?.focus();
  },
);
</script>

<style lang="scss">
.purchased-product-row {
  @apply grid gap-x-4 gap-y-3 border-b border-neutral-200 px-4 py-4;

  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas:
    "select item    item"
    ".      ordered price"
    "actions actions actions";

  &:last-child {
    @apply border-b-0;
  }

  @container (width >= theme("containers.3xl")) {
    @apply items-center gap-x-5 px-5;

    grid-template-columns: var(--purchased-products-columns);
    grid-template-areas: "select item ordered last price actions";
  }

  &__select {
    @apply flex pt-0.5;

    grid-area: select;

    @container (width >= theme("containers.3xl")) {
      @apply pt-0;
    }
  }

  &__item {
    @apply flex min-w-0 items-start gap-3;

    grid-area: item;
  }

  &__photo-link {
    @apply shrink-0;
  }

  &__photo {
    @apply size-14;
  }

  &__info {
    @apply flex min-w-0 flex-col items-start gap-1;
  }

  &__name {
    @apply line-clamp-2 text-sm font-bold;
  }

  &__meta {
    @apply max-w-full truncate text-xs text-neutral-600;
  }

  &__ordered {
    @apply flex min-w-0 flex-col gap-0.5 text-sm;

    grid-area: ordered;

    // Rows give the date its own column under its own header: the two parts become grid items of the row.
    @container (width >= theme("containers.3xl")) {
      @apply contents;
    }
  }

  &__ordered-count {
    @apply font-bold;

    @container (width >= theme("containers.3xl")) {
      grid-area: ordered;
    }
  }

  &__last {
    @apply text-neutral-600;

    @container (width >= theme("containers.3xl")) {
      grid-area: last;
    }
  }

  // Rows have a column header for the date; cards say what it is.
  &__label {
    @container (width >= theme("containers.3xl")) {
      @apply sr-only;
    }
  }

  &__price {
    @apply flex min-w-0 flex-col items-end gap-1 text-end;

    grid-area: price;
  }

  &__current {
    @apply text-base font-bold;
  }

  &__price-note {
    @apply flex flex-wrap items-center justify-end gap-x-1.5 gap-y-1 text-xs text-neutral-600;
  }

  &__actions {
    @apply flex items-center justify-between gap-3 border-t border-neutral-200 pt-2;

    grid-area: actions;

    @container (width >= theme("containers.3xl")) {
      @apply justify-end border-t-0 pt-0;
    }

    @media print {
      @apply hidden;
    }
  }

  &__reorder {
    @apply shrink-0;
  }

  &__quantity {
    @apply w-32 shrink-0;
  }

  &__history {
    grid-column: 1 / -1;
  }
}
</style>
