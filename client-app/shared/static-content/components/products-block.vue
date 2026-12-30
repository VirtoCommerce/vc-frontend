<template>
  <div
    class="products-block"
    :class="[background, 'print:bg-transparent']"
    v-track-item="displayProducts"
    data-vc-track="product-list"
    data-list-id="products_block"
    :data-list-name="title"
  >
    <div class="products-block__container">
      <VcTypography tag="h2" variant="h1" class="products-block__title">
        {{ title }}
      </VcTypography>

      <div class="products-block__subtitle">{{ subtitle }}</div>

      <VcProductsGrid
        :columns="{
          default: 1,
          xs: 2,
          sm: 2,
          md: Number(columnsAmountTablet),
          lg: Number(columnsAmountDesktop),
          xl: Number(columnsAmountDesktop),
          '2xl': Number(columnsAmountDesktop),
        }"
      >
        <ProductCard v-for="item in displayProducts" :key="item.id" :card-type="cardType" :product="item" />
      </VcProductsGrid>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, watchEffect } from "vue";
import { ProductCard, useProducts } from "@/shared/catalog";

interface IProps {
  background?: string;
  title?: string;
  subtitle?: string;
  count?: number;
  query?: string;
  filter?: string;
  cardType?: "full" | "short";
  columnsAmountDesktop?: string;
  columnsAmountTablet?: string;
  skus?: Array<{ sku: string }>;
}

const props = withDefaults(defineProps<IProps>(), {
  cardType: "full",
  count: 4,
  columnsAmountDesktop: "4",
  columnsAmountTablet: "3",
});

const { products, fetchProducts } = useProducts();

const skuCodes = computed(() => {
  const skus = Array.from(new Set(props.skus?.map((item) => item.sku)?.filter(Boolean) ?? []));
  if (!skus.length) {
    return [];
  }
  return skus;
});

const skuFilterExpression = computed(() => {
  if (!skuCodes.value.length) {
    return "";
  }
  return `"code":"${skuCodes.value.join('","')}"`;
});

const combinedFilter = computed(() => {
  const filters = [skuFilterExpression.value, props.filter].filter(Boolean);
  return filters.join(" ");
});

const displayProducts = computed(() => {
  if (!skuCodes.value.length) {
    return products.value;
  }

  const skuOrderMap = new Map(skuCodes.value.map((sku, index) => [sku, index]));

  return [...products.value].sort((a, b) => {
    const orderA = skuOrderMap.get(a.code) ?? Number.MAX_SAFE_INTEGER;
    const orderB = skuOrderMap.get(b.code) ?? Number.MAX_SAFE_INTEGER;
    return orderA - orderB;
  });
});

watchEffect(async () => {
  await fetchProducts({
    itemsPerPage: skuCodes.value.length || props.count,
    keyword: props.query,
    filter: combinedFilter.value || undefined,
  });
});
</script>

<style lang="scss">
.products-block {
  @apply py-10;

  @media (width >= theme("screens.lg")) {
    @apply py-24;
  }

  @media print {
    @apply py-4;
  }

  // The background is a class name that comes from page builder content.
  &.bg-neutral-800 {
    @apply text-additional-50;

    // The background does not print.
    @media print {
      @apply text-neutral-950;
    }
  }

  &__container {
    @apply mx-auto w-full max-w-screen-xl px-5;

    @media (width >= theme("screens.md")) {
      @apply px-12;
    }

    @media print {
      @apply px-0;
    }
  }

  &__title {
    --vc-typography-text-transform: none;

    @apply mb-2 text-center;

    // Keeps the heading on the sheet with the first row of cards.
    @media print {
      @apply break-after-avoid;
    }

    @media (width >= theme("screens.lg")) {
      @apply mb-4;
    }
  }

  &__subtitle {
    @apply mb-8 text-center;

    @media print {
      @apply mb-4 break-after-avoid;
    }

    @media (width >= theme("screens.lg")) {
      @apply text-lg;
    }
  }
}
</style>
