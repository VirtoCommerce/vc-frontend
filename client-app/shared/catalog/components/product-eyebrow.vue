<template>
  <span v-if="hasContent" class="product-eyebrow" data-test-id="product-eyebrow">
    <span v-if="maker" class="product-eyebrow__maker" data-test-id="product-eyebrow-maker">{{ maker }}</span>

    <ProductOptionsBadge :has-variations="product.hasVariations" :is-configurable="product.isConfigurable" />

    <PurchasedBeforeBadge v-if="showPurchased" size="sm" />
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useProductMaker } from "@/shared/catalog/composables/useProductMaker";
import ProductOptionsBadge from "./product-options-badge.vue";
import PurchasedBeforeBadge from "./purchased-before-badge.vue";
import type { Product } from "@/core/api/graphql/types";

interface IProps {
  product: Pick<Product, "brandName" | "vendor" | "hasVariations" | "isConfigurable" | "isPurchased">;
  /** Leaves the purchased-before badge out, for a card that marks it on the photo. */
  hidePurchasedBadge?: boolean;
}

const props = defineProps<IProps>();

const { getMaker, hasEyebrow } = useProductMaker();

const maker = computed(() => getMaker(props.product));

const showPurchased = computed(() => props.product.isPurchased && !props.hidePurchasedBadge);

const hasContent = computed(() => hasEyebrow(props.product, { withPurchased: !props.hidePurchasedBadge }));
</script>

<style lang="scss">
// The parts of a product's eyebrow line: the line's own container lays them out.
.product-eyebrow {
  @apply contents;

  &__maker {
    @apply truncate;
  }
}
</style>
