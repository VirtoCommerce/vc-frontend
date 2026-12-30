<template>
  <VcProductCard v-track-item="product" class="product-card-related" data-vc-track="product-card" :background="false">
    <template #media>
      <VcProductImage :img-src="product.imgSrc" :images="product.images" :alt="product.name" />

      <VcProductActions direction="vertical" with-background>
        <AddToList :product="product" />

        <ExtensionPointList category="productActions" :product="product" :condition-params="product" />
      </VcProductActions>
    </template>

    <VcProductTitle
      data-vc-track="product-link"
      lines-number="2"
      fix-height
      :to="link"
      :title="product.name"
      :target="browserTarget"
      @click="$emit('linkClick', $event)"
    >
      {{ product.name }}
    </VcProductTitle>

    <VcProductPrice
      :actual-price="price?.actual"
      :list-price="price?.list"
      :with-from-label="product.hasVariations || product.isConfigurable"
      single-line
    />

    <VcProductButton
      v-if="product.isConfigurable"
      :to="link"
      :button-text="$t('pages.catalog.customize_button')"
      icon="cube-transparent"
      :target="browserTarget"
    />

    <VcProductButton
      v-else-if="product.hasVariations"
      :to="link"
      :target="browserTarget"
      variant="outline"
      :button-text="$t('pages.catalog.variations_button', variationsCount)"
    />

    <AddToCartSimple v-else class="product-card-related__add-to-cart" :product="product" reserved-space />
  </VcProductCard>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useBrowserTarget } from "@/core/composables";
import { getProductRoute } from "@/core/utilities";
import { getVariationsCount } from "@/shared/catalog/utilities/variations";
import { AddToList } from "@/shared/wishlists";
import type { Product } from "@/core/api/graphql/types";
import type { RouteLocationRaw } from "vue-router";
import AddToCartSimple from "@/shared/cart/components/add-to-cart-simple.vue";

interface IEmits {
  (event: "linkClick", globalEvent: MouseEvent): void;
}

interface IProps {
  product: Product;
}

defineEmits<IEmits>();

const props = defineProps<IProps>();

const price = computed(() => (props.product.hasVariations ? props.product.minVariationPrice : props.product.price));

const link = computed<RouteLocationRaw>(() => getProductRoute(props.product.id, props.product.slug));

const variationsCount = computed(() => getVariationsCount(props.product));

const { browserTarget } = useBrowserTarget();
</script>

<style lang="scss">
.product-card-related {
  &__add-to-cart {
    @media print {
      @apply hidden;
    }
  }
}
</style>
