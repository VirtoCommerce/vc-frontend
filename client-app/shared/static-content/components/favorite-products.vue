<template>
  <VcContainer class="favorite-products">
    <VcWidget
      size="lg"
      :class="background"
      :style="{
        backgroundColor: !background ? widgetBackground?.color : null,
        backgroundImage: `url(${widgetBackground?.image})`,
      }"
    >
      <template v-if="title" #header>
        <VcTypography tag="h3">
          <span :style="{ color: title?.color }">{{ title?.text }}</span>

          <span class="favorite-products__separator"> / </span>

          <span :style="{ color: subtitle?.color }">{{ subtitle?.text }}</span>
        </VcTypography>
      </template>

      <div
        class="favorite-products__grid"
        v-track-item="products"
        data-vc-track="product-list"
        data-list-id="favorite_products"
        :data-list-name="title?.text"
      >
        <VcProductCard
          v-for="item in products"
          :key="item.id"
          v-track-item="item"
          data-vc-track="product-card"
          :view-mode="viewMode"
          border
        >
          <VcProductImage :img-src="item.imgSrc" :alt="item.name" />

          <VcProductTitle
            data-vc-track="product-link"
            lines-number="2"
            :to="productsRoutes[item.id]"
            :title="item.name"
          >
            {{ item.name }}
          </VcProductTitle>

          <VcProductVendor v-if="$cfg.vendor_enabled">
            {{ item.vendor?.name }}
          </VcProductVendor>

          <VcProductPrice
            v-if="item.hasVariations"
            with-from-label
            :actual-price="item.minVariationPrice?.actual"
            :list-price="item.minVariationPrice?.list"
          />

          <VcProductPrice v-else :actual-price="item.price.actual" :list-price="item.price.list" />
        </VcProductCard>
      </div>
    </VcWidget>
  </VcContainer>
</template>

<script setup lang="ts">
import { watchEffect } from "vue";
import { useProductsRoutes } from "@/core/composables";
import { useProducts } from "@/shared/catalog";

interface IProps {
  background?: string | null;
  widgetBackground?: {
    color?: string;
    image?: string;
  };
  title?: {
    text?: string;
    color?: string;
  };
  subtitle?: {
    text?: string;
    color?: string;
  };
  count?: number;
  query?: string;
  filter?: string;
  viewMode?: "grid" | "list";
}

const props = withDefaults(defineProps<IProps>(), {
  cardType: "list",
  count: 4,
  columnsAmountDesktop: "4",
  columnsAmountTablet: "3",
});

const { products, fetchProducts } = useProducts();
const productsRoutes = useProductsRoutes(products);

watchEffect(async () => {
  await fetchProducts({
    itemsPerPage: props.count,
    keyword: props.query,
    filter: props.filter,
  });
});
</script>

<style lang="scss">
.favorite-products {
  &__separator {
    @apply text-primary-400;
  }

  &__grid {
    @apply grid gap-6;

    @media (width >= theme("screens.sm")) {
      @apply grid-cols-2;
    }

    @media (width >= theme("screens.lg")) {
      @apply grid-cols-4;
    }
  }
}
</style>
