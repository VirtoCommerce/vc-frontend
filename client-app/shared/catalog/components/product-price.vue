<template>
  <div class="product-price" :class="{ 'product-price--compact': compact }">
    <template v-if="product.hasVariations && templateLayout === PRODUCT_VARIATIONS_LAYOUT_PROPERTY_VALUES.b2c">
      <div class="product-price__header">
        <div class="product-price__label">
          {{ $t("pages.product.price_label") }}
        </div>

        <Price
          v-if="variationResult && variationResult.price?.actual?.amount > 0"
          class="product-price__value"
          :value="variationResult.price"
        />

        <VcTooltip v-else>
          <template #trigger>
            <span class="product-price__unavailable">
              <VcIcon name="information-circle" size="xs" aria-hidden="true" />

              {{ $t("common.labels.not_available") }}
            </span>
          </template>

          <template #content>
            <span v-if="variationResult">
              {{ $t("shared.catalog.product_details.options.price_unavailable") }}
            </span>

            <span v-else>
              {{ $t("shared.catalog.product_details.options.select_to_proceed") }}
            </span>
          </template>
        </VcTooltip>
      </div>

      <div class="product-price__actions">
        <template v-if="variationResult && variationResult.price?.actual?.amount > 0">
          <component :is="product.isConfigurable ? AddToCart : AddToCartSimple" :product="variationResult">
            <InStock
              :is-in-stock="variationResult.availabilityData?.isInStock"
              :is-digital="isDigital"
              :quantity="variationResult.availabilityData?.availableQuantity"
            />

            <CountInCart :product-id="variationResult.id" />
          </component>

          <ExtensionPoint
            v-if="
              !product.isConfigurable &&
              $canRenderExtensionPoint('productPage', EXTENSION_NAMES.productPage.purchaseOptions, variationResult)
            "
            :key="variationResult.id"
            :name="EXTENSION_NAMES.productPage.purchaseOptions"
            category="productPage"
            :product="variationResult"
          />
        </template>

        <div v-else>
          <VcButton
            class="product-price__disabled-button"
            disabled
            :title="$t('shared.catalog.product_details.options.select_to_proceed')"
          >
            {{ $t("ui_kit.buttons.add_to_cart") }}
          </VcButton>

          <VcAlert
            v-if="variationResult"
            class="product-price__alert"
            color="warning"
            size="sm"
            variant="solid-light"
            icon
          >
            {{ $t("shared.catalog.product_details.options.price_unavailable") }}
          </VcAlert>
        </div>
      </div>
    </template>

    <template v-else-if="product.hasVariations">
      <div class="product-price__variations">
        <span class="product-price__variations-label">
          {{ $t("pages.product.variations_in_cart_label") }}
        </span>

        <span class="product-price__variations-count">
          {{ variationsInCartQty }}
        </span>
      </div>

      <VcButton class="product-price__cart-button" :to="{ name: ROUTES.CART.NAME }" full-width>
        {{ $t("pages.product.view_cart_button") }}
      </VcButton>
    </template>

    <template v-else>
      <ConfigurationPriceBreakdown
        v-if="isBreakdownShown"
        class="product-price__breakdown"
        :base-price="product.price"
        :options-price="configuredLineItem?.optionsPrice"
        :loading="configuredLineItemLoading"
      />

      <div class="product-price__header">
        <div class="product-price__label" data-test-id="product-price-label">
          {{ isBreakdownShown ? $t("common.labels.total") : $t("pages.product.price_label") }}
        </div>

        <Price class="product-price__value" :loading="configuredLineItemLoading" :value="price" />
      </div>

      <div class="product-price__actions">
        <ExtensionPoint
          v-if="$canRenderExtensionPoint('productPage', EXTENSION_NAMES.productPage.sidebarButton, product)"
          :name="EXTENSION_NAMES.productPage.sidebarButton"
          category="productPage"
          :product="product"
        />

        <template v-else>
          <component :is="product.isConfigurable ? AddToCart : AddToCartSimple" :product="product">
            <InStock
              :is-in-stock="product.availabilityData?.isInStock"
              :is-digital="isDigital"
              :quantity="product.availabilityData?.availableQuantity"
            />

            <CountInCart
              v-if="!product.isConfigurable || configurableLineItemId"
              :product-id="product.id"
              :line-item-id="product.isConfigurable ? configurableLineItemId : undefined"
            />
          </component>

          <ExtensionPoint
            v-if="$canRenderExtensionPoint('productPage', EXTENSION_NAMES.productPage.purchaseOptions, product)"
            :key="product.id"
            :name="EXTENSION_NAMES.productPage.purchaseOptions"
            category="productPage"
            :product="product"
          />
        </template>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, toRef } from "vue";
import { ProductType } from "@/core/enums";
import { ROUTES } from "@/router/routes/constants";
import { AddToCart } from "@/shared/cart";
import { useShortCart } from "@/shared/cart/composables";
import { useConfigurableLineItemId, useConfigurableProduct } from "@/shared/catalog/composables";
import { useProductVariationProperties } from "@/shared/catalog/composables/useProductVariationProperties";
import { PRODUCT_VARIATIONS_LAYOUT_PROPERTY_VALUES } from "@/shared/catalog/constants/product";
import { EXTENSION_NAMES } from "@/shared/common/constants";
import ConfigurationPriceBreakdown from "./configuration/configuration-price-breakdown.vue";
import CountInCart from "./count-in-cart.vue";
import InStock from "./in-stock.vue";
import Price from "./price.vue";
import type { MoneyType, PriceType, Product } from "@/core/api/graphql/types";
import AddToCartSimple from "@/shared/cart/components/add-to-cart-simple.vue";

interface IProps {
  product: Product;
  variations?: Product[];
  templateLayout?: string;
  /** Layout for the floating mobile bar: a tighter gap above the add-to-cart button and no price breakdown unless `withBreakdown` is set. */
  compact?: boolean;
  /** Shows a configurable product's price breakdown in the compact layout too. */
  withBreakdown?: boolean;
}

const props = defineProps<IProps>();

const product = toRef(props, "product");
const variations = toRef(props, "variations");

const { cart } = useShortCart();
const { configuredLineItem, loading: configuredLineItemLoading } = useConfigurableProduct(product.value.id);
const { variationResult } = useProductVariationProperties(computed(() => variations.value ?? []));
const { configurableLineItemId } = useConfigurableLineItemId();

const isDigital = computed<boolean>(() => props.product.productType === ProductType.Digital);

// The label says "Total" only when the rows it totals are on screen; the breakdown needs both prices.
const isBreakdownShown = computed<boolean>(
  () =>
    !!props.product.isConfigurable &&
    (!props.compact || props.withBreakdown) &&
    !!props.product.price?.actual &&
    !!configuredLineItem.value?.optionsPrice,
);

const variationsInCartQty = computed<number>(() => {
  if (!props.product) {
    return 0;
  }

  const variationsIds = props.variations?.map((variation) => variation.id) ?? [];
  const variationsInCart = cart.value?.items.filter((item) => variationsIds.includes(item.productId));

  return variationsInCart?.length ?? 0;
});

const price = computed<PriceType | { actual: MoneyType; list: MoneyType } | undefined>(() => {
  if (props.product.isConfigurable && configuredLineItem.value) {
    return {
      actual: configuredLineItem.value.extendedPrice as MoneyType,
      list: configuredLineItem.value.listPrice as MoneyType,
    };
  }
  return props.product.price;
});
</script>

<style lang="scss" scoped>
.product-price {
  $compact: "";

  &--compact {
    $compact: &;
  }

  &__header {
    @apply flex items-center justify-between gap-x-2;
  }

  &__label {
    @apply text-base font-bold;
  }

  &__unavailable {
    @apply flex items-center gap-1 text-primary-500;
  }

  &__breakdown {
    @apply mb-3;
  }

  &__actions {
    @apply mt-4 print:hidden;

    #{$compact} & {
      @apply mt-2;
    }
  }

  &__disabled-button {
    @apply w-full cursor-not-allowed;
  }

  &__alert {
    @apply mt-4;
  }

  &__variations {
    @apply flex flex-wrap justify-between gap-x-2 text-base font-bold;
  }

  &__variations-count {
    @apply text-[--price-color];
  }

  &__cart-button {
    @apply mt-4 print:hidden;
  }
}
</style>
