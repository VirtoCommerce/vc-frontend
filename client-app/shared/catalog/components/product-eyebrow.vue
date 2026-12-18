<template>
  <span v-if="hasContent" class="product-eyebrow">
    <span v-if="maker" class="product-eyebrow__maker">{{ maker }}</span>

    <ProductOptionsBadge :has-variations="product.hasVariations" :is-configurable="product.isConfigurable" />

    <PurchasedBeforeBadge v-if="product.isPurchased" size="sm" />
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
}

const props = defineProps<IProps>();

const { getMaker } = useProductMaker();

const maker = computed(() => getMaker(props.product));

const hasContent = computed(
  () => !!maker.value || props.product.hasVariations || props.product.isConfigurable || props.product.isPurchased,
);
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
