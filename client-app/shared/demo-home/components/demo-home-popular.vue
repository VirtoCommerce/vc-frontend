<template>
  <DemoHomePlate v-if="fetchingProducts || products.length" class="demo-home-popular" :aria-labelledby="titleId">
    <DemoHomeHeading
      :eyebrow="t('pages.demo_home.popular.eyebrow')"
      :title="t('pages.demo_home.popular.title')"
      :title-id="titleId"
      :to="ROUTES.CATALOG.PATH"
      :link-text="t('pages.demo_home.popular.see_all')"
    />

    <!-- The skeletons hold the row's place while the first products load. -->
    <div v-if="fetchingProducts && !products.length" class="demo-home-popular__list" aria-busy="true">
      <ProductSkeletonGrid v-for="i in PRODUCTS_COUNT" :key="i" class="demo-home-popular__card" />
    </div>

    <div
      v-else
      v-track-item="products"
      data-vc-track="product-list"
      data-list-id="demo_home_popular"
      :data-list-name="t('pages.demo_home.popular.title')"
      class="demo-home-popular__list"
    >
      <ProductCard
        v-for="product in products"
        :key="product.id"
        :product="product"
        lazy
        class="demo-home-popular__card"
      />
    </div>
  </DemoHomePlate>
</template>

<script setup lang="ts">
import { onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { ROUTES } from "@/router/routes/constants";
import ProductCard from "@/shared/catalog/components/product-card.vue";
import ProductSkeletonGrid from "@/shared/catalog/components/product-skeleton-grid.vue";
import { useProducts } from "@/shared/catalog/composables/useProducts";
import { useComponentId } from "@/ui-kit/composables";
import DemoHomeHeading from "./demo-home-heading.vue";
import DemoHomePlate from "./demo-home-plate.vue";

// No category id: the store catalog's first products in its default order, so any fork's catalog fills the row.
const PRODUCTS_COUNT = 10;

const { t } = useI18n();

const titleId = useComponentId("demo-home-popular");

const { products, fetchingProducts, fetchProducts } = useProducts();

onMounted(() => fetchProducts({ itemsPerPage: PRODUCTS_COUNT }));
</script>

<style lang="scss">
// Not VcProductsGrid, so a design can turn the row into a scroller.
.demo-home-popular {
  &__list {
    @apply grid grid-cols-2 gap-3;

    @media (width >= theme("screens.xs")) {
      @apply grid-cols-3;
    }

    @media (width >= theme("screens.sm")) {
      @apply grid-cols-4 gap-5;
    }

    @media (width >= theme("screens.lg")) {
      @apply grid-cols-5;
    }
  }
}
</style>
