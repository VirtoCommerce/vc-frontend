<template>
  <QuantityControl
    :mode="$cfg.product_quantity_control"
    :model-value="enteredQuantity"
    :name="product.id"
    :count-in-cart="countInCart"
    :min-quantity="product.minQuantity"
    :max-quantity="maxQty"
    :pack-size="product.packSize"
    :is-active="product.availabilityData?.isActive"
    :is-available="product.availabilityData?.isAvailable"
    :is-buyable="product.availabilityData?.isBuyable"
    :is-in-stock="product.availabilityData?.isInStock"
    :available-quantity="product.availabilityData?.availableQuantity"
    :message="errorMessage || notAvailableMessage"
    :disabled="$cfg.product_quantity_control === 'stepper' ? disabledStepper : disabled"
    :loading="$cfg.product_quantity_control === 'stepper' ? false : loading"
    :show-empty-details="reservedSpace"
    validate-on-mount
    :timeout="DEFAULT_DEBOUNCE_IN_MS"
    :allow-zero="$cfg.product_quantity_control === 'stepper'"
    @update:model-value="onInput"
    @update:cart-item-quantity="onChange"
    @update:validation="onValidationUpdate"
  >
    <slot />
  </QuantityControl>
</template>

<script setup lang="ts">
import { isDefined } from "@vueuse/core";
import { computed, ref, toRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useHistoricalEvents } from "@/core/composables";
import { useAnalytics } from "@/core/composables/useAnalytics";
import { useAnalyticsUtils } from "@/core/composables/useAnalyticsUtils";
import { useThemeContext } from "@/core/composables/useThemeContext";
import { LINE_ITEM_QUANTITY_LIMIT } from "@/core/constants";
import { Logger } from "@/core/utilities";
import { useShortCart } from "@/shared/cart/composables";
import { DEFAULT_DEBOUNCE_IN_MS } from "../constants";
import type { Product, ShortLineItemFragment, VariationType } from "@/core/api/graphql/types";
import QuantityControl from "@/shared/common/components/quantity-control.vue";

const props = defineProps<IProps>();

type ProductType = Product | VariationType;

interface IProps {
  product: ProductType;
  reservedSpace?: boolean;
}

const product = toRef(props, "product");
const { cart, updateItemCartQuantity } = useShortCart();
const { t } = useI18n();
const { trackAddItemToCart } = useAnalyticsUtils();
const { pushHistoricalEvent } = useHistoricalEvents();
const { themeContext } = useThemeContext();
const { analytics } = useAnalytics();

const loading = ref(false);
const errorMessage = ref<string | undefined>();

// Quick changes share one request and its answer, and `cart` already shows them. So what an answer changed is told by
// the line of the answer before, and only the first of the changes is compared with `cart`.
let unanswered: { productId: string; calls: number; line?: ShortLineItemFragment } | undefined;

const notAvailableMessage = computed(() => {
  if (!product.value.availabilityData?.isBuyable || !product.value.availabilityData?.isAvailable) {
    return t("validation_error.CART_PRODUCT_UNAVAILABLE");
  }
  return undefined;
});

const defaultMinQuantity = computed(() => (themeContext.value.settings.product_quantity_control === "button" ? 1 : 0));
const disabled = computed(() => loading.value || !product.value.availabilityData?.isAvailable);
const disabledStepper = computed(() => !product.value.availabilityData?.isAvailable);
const countInCart = computed(() => getLineItem(cart.value?.items, product.value)?.quantity || 0);
const minQty = computed(() => product.value.minQuantity || defaultMinQuantity.value);
const maxQty = computed(() =>
  Math.min(
    product.value.availabilityData?.availableQuantity || LINE_ITEM_QUANTITY_LIMIT,
    isDefined(product.value.maxQuantity) && product.value.maxQuantity !== 0
      ? product.value.maxQuantity
      : LINE_ITEM_QUANTITY_LIMIT,
  ),
);
const defaultQuantity = computed(() =>
  themeContext.value.settings.product_quantity_control === "button"
    ? countInCart.value || minQty.value
    : countInCart.value,
);
const enteredQuantity = ref(disabled.value ? undefined : defaultQuantity.value);

function onInput(value: number): void {
  if (!Number.isFinite(value)) {
    enteredQuantity.value = undefined;
  } else if (value > LINE_ITEM_QUANTITY_LIMIT) {
    enteredQuantity.value = LINE_ITEM_QUANTITY_LIMIT;
  } else {
    enteredQuantity.value = value;
  }
}

async function onChange() {
  loading.value = true;

  try {
    await updateOrAddToCart(product.value, enteredQuantity.value);
  } finally {
    loading.value = false;
  }
}

async function updateOrAddToCart(changedProduct: ProductType, qty?: number) {
  if (qty === undefined) {
    return;
  }

  if (unanswered?.productId !== changedProduct.id) {
    unanswered = { productId: changedProduct.id, calls: 0, line: getLineItem(cart.value?.items, changedProduct) };
  }

  const current = unanswered;
  current.calls++;

  try {
    const result = await updateItemCartQuantity(changedProduct.id, qty, changedProduct.price.currency);
    const updatedCart = result?.data?.updateCartQuantity;

    if (updatedCart) {
      const line = getLineItem(updatedCart.items, changedProduct);
      trackChange(changedProduct, line, current.line);
      current.line = line;
    }
  } catch (e) {
    Logger.error("Error updating item quantity in add to cart simple component", e);
  } finally {
    current.calls--;

    if (!current.calls && unanswered === current) {
      unanswered = undefined;
    }
  }
}

/** By the cart's answers: it can refuse a quantity without an error. */
function trackChange(
  changedProduct: ProductType,
  line: ShortLineItemFragment | undefined,
  previousLine: ShortLineItemFragment | undefined,
): void {
  const quantity = line?.quantity ?? 0;
  const previousQuantity = previousLine?.quantity ?? 0;

  if (quantity === previousQuantity) {
    return;
  }

  if (previousLine) {
    analytics("updateCartItem", previousLine.sku, quantity, previousQuantity);
  } else {
    trackAddItemToCart(changedProduct, quantity);
    void pushHistoricalEvent({ eventType: "addToCart", productId: changedProduct.id });
  }
}

function getLineItem(
  items: ShortLineItemFragment[] | undefined,
  { id, price }: ProductType,
): ShortLineItemFragment | undefined {
  return items?.find((item) => item.productId === id && item.currencyCode === price.currency);
}

function onValidationUpdate(validation: { isValid: true } | { isValid: false; errorMessage: string }) {
  if (product.value.availabilityData?.isBuyable && !validation.isValid) {
    errorMessage.value = validation.errorMessage;
  } else {
    errorMessage.value = undefined;
  }
}

watch(
  () => product.value.id,
  () => {
    enteredQuantity.value = disabled.value ? undefined : defaultQuantity.value;
  },
);
</script>
