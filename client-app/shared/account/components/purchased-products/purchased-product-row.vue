<template>
  <component
    :is="card ? 'article' : 'tr'"
    class="purchased-product-row"
    :class="{ 'purchased-product-row--card': card, 'purchased-product-row--expanded': expanded }"
    :aria-labelledby="card ? titleId : undefined"
  >
    <component :is="cellTag" class="purchased-product-row__cell purchased-product-row__cell--select">
      <VcCheckbox
        size="sm"
        :model-value="selected"
        :disabled="!selectable || disabled"
        :aria-label="$t('pages.account.orders.by_item.select_item', { name: product.name })"
        :test-id="`purchased-product-${product.sku}-checkbox`"
        @change="emit('select', $event)"
      />
    </component>

    <component :is="cellTag" class="purchased-product-row__cell purchased-product-row__cell--item">
      <div class="purchased-product-row__item">
        <router-link
          v-if="productRoute"
          :to="productRoute"
          class="purchased-product-row__photo-link"
          tabindex="-1"
          aria-hidden="true"
        >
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
            show-low-stock
            :is-in-stock="isSold && line.product.availabilityData.isInStock"
            :is-available="isSold"
            :quantity="line.product.availabilityData.availableQuantity"
            :is-digital="line.product.productType === ProductType.Digital"
          />
        </div>
      </div>
    </component>

    <component :is="cellTag" class="purchased-product-row__cell purchased-product-row__cell--ordered">
      <span class="purchased-product-row__ordered-count">{{ ordersAndUnits }}</span>

      <span v-if="card" class="purchased-product-row__last">
        {{ $t("pages.account.orders.by_item.last_ordered_on", { date: $d(product.lastOrderedDate, "short") }) }}
      </span>
    </component>

    <component :is="cellTag" v-if="!card" class="purchased-product-row__cell purchased-product-row__cell--last">
      {{ $d(product.lastOrderedDate, "short") }}
    </component>

    <component :is="cellTag" class="purchased-product-row__cell purchased-product-row__cell--price">
      <div class="purchased-product-row__price">
        <Price v-if="currentPrice" class="purchased-product-row__current" :value="currentPrice" />

        <span v-if="priceChange" class="purchased-product-row__price-note">
          <OrderPriceChangeBadge :change="priceChange" />

          {{ $t("pages.account.orders.reorder.was_price", { price: product.lastListPrice.formattedAmount }) }}
        </span>

        <span v-else-if="isSamePrice" class="purchased-product-row__price-note">
          {{ $t("pages.account.orders.by_item.same_price") }}
        </span>
      </div>
    </component>

    <component :is="cellTag" class="purchased-product-row__cell purchased-product-row__cell--actions">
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
    </component>

    <div v-if="card && expanded" class="purchased-product-row__history">
      <PurchasedProductHistory
        :id="historyId"
        :product-id="product.productId"
        :order-scope="orderScope"
        @show-orders="emit('showOrders')"
      />
    </div>
  </component>

  <tr v-if="!card && expanded" class="purchased-product-row__history-row">
    <td
      class="purchased-product-row__history-cell"
      :colspan="TABLE_COLUMNS_COUNT"
      :data-test-id="`purchased-product-${product.sku}-history-cell`"
    >
      <PurchasedProductHistory
        :id="historyId"
        :product-id="product.productId"
        :order-scope="orderScope"
        @show-orders="emit('showOrders')"
      />
    </td>
  </tr>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ProductType } from "@/core/enums";
import { getProductRoute, getReorderPriceChange } from "@/core/utilities";
import { DEFAULT_DEBOUNCE_IN_MS, useShortCart } from "@/shared/cart";
import { InStock, Price } from "@/shared/catalog";
import { useComponentId } from "@/ui-kit/composables";
import OrderLinePhoto from "../orders/order-line-photo.vue";
import OrderPriceChangeBadge from "../orders/order-price-change-badge.vue";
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

interface IProps {
  product: PurchasedProductFragment;
  orderScope: OrderScopeType;
  /** Current limits and stock of the product; absent until they are loaded. */
  line?: ReorderLineType;
  selected?: boolean;
  /** Whether the table lets this row be selected; the table owns the rule so "Select all" agrees with the row. */
  selectable?: boolean;
  disabled?: boolean;
  /** Renders a card for VcTable's mobile view instead of table rows. */
  card?: boolean;
}

const emit = defineEmits<IEmits>();

const props = defineProps<IProps>();

// The stepper's width, so the row keeps its size when Reorder turns into the stepper.
const ACTION_MIN_WIDTH = "8rem";
// The selection cell and the five columns of the items table.
const TABLE_COLUMNS_COUNT = 6;

const { t, n } = useI18n();
const { cart, changeItemQuantityBatched, changeItemQuantityBatchedOverflowed } = useShortCart();

const titleId = useComponentId("purchased-product-row-title");
const historyId = useComponentId("purchased-product-row-history");

const expanded = ref(false);

const cellTag = computed(() => (props.card ? "div" : "td"));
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

// The server also calls a product with no stock not available, which the stock chip reads as no longer sold.
const isSold = computed(
  () => props.line?.unavailableReason === "outOfStock" || !!props.line?.product?.availabilityData.isAvailable,
);

const unavailableTitle = computed(() => {
  switch (props.line?.unavailableReason) {
    case "unavailable":
      return t("common.messages.product_no_longer_available");
    case "outOfStock":
      return t("common.messages.product_out_of_stock");
    default:
      return undefined;
  }
});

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

// Both prices are for the last ordered quantity: `currentPrice.actual` is the price of a single unit.
const currentPrice = computed(() => {
  const { currentListPrice: list, currentPrice: price, lastQuantity } = props.product;

  if (!list) {
    return undefined;
  }

  const tier = price?.tierPrices
    .filter(({ quantity }) => quantity <= lastQuantity)
    .sort((a, b) => b.quantity - a.quantity)[0];

  return { list, actual: tier?.price ?? price?.actual ?? list };
});

// Catalog prices before discounts on both sides, as the server compares them for "Price changed": a discount does
// not read as a price change.
const isSamePrice = computed(() => !!props.product.currentListPrice && !props.product.isPriceChanged);
const priceChange = computed(() =>
  props.product.isPriceChanged
    ? getReorderPriceChange(props.product.lastListPrice, props.product.currentListPrice ?? undefined)
    : undefined,
);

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
    // The stepper and the button are kit components with no focus API: their own control is found in the cell.
    (
      actionsElement.value?.querySelector<HTMLElement>("input:not(:disabled)") ??
      actionsElement.value?.querySelector<HTMLElement>("button:not(:disabled)")
    )?.focus();
  },
);
</script>

<style lang="scss">
.purchased-product-row {
  $card: "";

  @apply border-b border-neutral-200;

  &--card {
    $card: &;

    @apply grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4 gap-y-3 p-4;

    grid-template-areas:
      "select  item    item"
      ".       ordered price"
      "actions actions actions";
  }

  &--expanded:not(#{$card}),
  &:last-child {
    @apply border-b-0;
  }

  &__cell {
    @apply px-4 py-3 text-sm;

    #{$card} & {
      @apply p-0;
    }

    &--select {
      @apply w-px;

      #{$card} & {
        @apply w-auto pt-0.5;

        grid-area: select;
      }
    }

    &--item {
      // The column takes the space the others leave instead of growing with its text.
      @apply w-full max-w-0;

      #{$card} & {
        @apply w-auto max-w-none;

        grid-area: item;
      }
    }

    &--ordered {
      #{$card} & {
        @apply flex flex-col gap-0.5;

        grid-area: ordered;
      }
    }

    &--last {
      @apply text-neutral-600;
    }

    &--price {
      #{$card} & {
        grid-area: price;
      }
    }

    &--actions {
      #{$card} & {
        @apply border-t border-neutral-200 pt-2;

        grid-area: actions;
      }

      @media print {
        @apply hidden;
      }
    }
  }

  &__item {
    @apply flex min-w-0 items-start gap-3;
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

  &__ordered-count {
    @apply font-bold;
  }

  &__last {
    @apply text-neutral-600;
  }

  &__price {
    @apply flex min-w-0 flex-col items-end gap-1 text-end;
  }

  &__current {
    @apply justify-end text-base;
  }

  &__price-note {
    @apply flex flex-wrap items-center justify-end gap-x-1.5 gap-y-1 text-xs text-neutral-600;
  }

  &__actions {
    @apply flex items-center justify-end gap-2;

    #{$card} & {
      @apply justify-between;
    }
  }

  &__reorder {
    @apply shrink-0;
  }

  &__quantity {
    @apply w-32 shrink-0;
  }

  &__history {
    @apply col-span-full;
  }

  &__history-row {
    @apply border-b border-neutral-200;

    &:last-child {
      @apply border-b-0;
    }
  }

  &__history-cell {
    @apply px-4 pb-4;
  }
}
</style>
