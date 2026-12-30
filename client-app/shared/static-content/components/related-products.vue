<template>
  <!-- Related products section -->
  <VcWidget
    v-if="relatedProducts?.length"
    class="related-products"
    :title="title"
    prepend-icon="cube"
    size="lg"
    v-track-item="relatedProducts"
    data-vc-track="product-list"
    data-list-id="related_products"
    :data-list-name="`${title} ${productName}`"
    :data-related-id="productId"
    data-related-type="product"
  >
    <VcProductsGrid v-if="lg" short :columns="{ default: 2, xs: 3, sm: 4 }">
      <ProductCardRelated v-for="(item, index) in relatedProducts" :key="index" :product="item" />
    </VcProductsGrid>

    <VcCarousel v-else :slides="relatedProducts" :options="relatedProductsCarouselOptions" navigation>
      <template #slide="{ slide: item }">
        <div class="related-products__slide">
          <ProductCardRelated class="related-products__card" :product="item" />
        </div>
      </template>
    </VcCarousel>
  </VcWidget>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { extractNumberFromString } from "@/core/utilities";
import { ProductCardRelated } from "@/shared/catalog";
import { useBreakpoints } from "@/ui-kit/composables";
import { BREAKPOINTS } from "@/ui-kit/constants";
import type { Product } from "@/core/api/graphql/types";

interface IProps {
  relatedProducts?: Product[];
  productId: string;
  productName: string;
}

defineProps<IProps>();

const { t } = useI18n();
const breakpoints = useBreakpoints(BREAKPOINTS);

const title = computed(() => t("pages.product.related_product_section_title"));
const lg = breakpoints.smaller("lg");

const xlScreenWidth = extractNumberFromString(BREAKPOINTS.xl);
const xxlScreenWidth = extractNumberFromString(BREAKPOINTS["2xl"]);

const relatedProductsCarouselOptions: ICarouselOptions = {
  slidesPerView: 5,
  slidesPerGroup: 5,
  breakpoints: {
    [xlScreenWidth]: {
      slidesPerView: 6,
      slidesPerGroup: 6,
    },
    [xxlScreenWidth]: {
      slidesPerView: 7,
      slidesPerGroup: 7,
    },
  },
};
</script>

<style lang="scss">
.related-products {
  &__slide {
    @apply h-full p-3;

    @media print {
      @apply p-0;
    }
  }

  &__card {
    @apply h-full;
  }
}
</style>
