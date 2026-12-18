<template>
  <InStock
    show-low-stock
    :text-enabled="textEnabled"
    :is-in-stock="product.availabilityData?.isInStock"
    :is-digital="product.productType === ProductType.Digital"
    :quantity="product.availabilityData?.availableQuantity"
  />

  <!-- A configurable product is in the cart per configuration, which a card does not know. -->
  <CountInCart v-if="!product.isConfigurable" :product-id="product.id" :currency="product.price.currency" />
</template>

<script setup lang="ts">
import { ProductType } from "@/core/enums";
import CountInCart from "./count-in-cart.vue";
import InStock from "./in-stock.vue";
import type { Product } from "@/core/api/graphql/types";

interface IProps {
  product: Product;
  /** Name a known count as "In stock: N"; without it the count stands alone, titled "In stock". */
  textEnabled?: boolean;
}

withDefaults(defineProps<IProps>(), {
  textEnabled: true,
});
</script>
