<template>
  <div v-if="base && options" class="configuration-price-breakdown" data-test-id="configuration-price-breakdown">
    <VcLoaderOverlay v-if="loading" />

    <i18n-t keypath="shared.catalog.product_details.product_configuration.price_breakdown" tag="span">
      <template #base>
        <VcPriceDisplay class="configuration-price-breakdown__value" :value="base" />
      </template>

      <template #options>
        <VcPriceDisplay class="configuration-price-breakdown__value" :value="options" />
      </template>
    </i18n-t>
  </div>
</template>

<script setup lang="ts">
import { computed, toRef } from "vue";
import { useConfigurableProduct } from "@/shared/catalog/composables";
import type { PriceType } from "@/core/api/graphql/types";

interface IProps {
  productId: string;
  basePrice?: PriceType;
}

const props = defineProps<IProps>();

const configurableProductId = toRef(props, "productId");
const { configuredLineItem, loading } = useConfigurableProduct(configurableProductId.value);

const base = computed(() => props.basePrice?.actual);

const options = computed(() => configuredLineItem.value?.optionsPrice);
</script>

<style lang="scss">
.configuration-price-breakdown {
  @apply relative mt-1 text-end text-sm text-neutral-700;

  &__value {
    @apply font-bold text-[--price-color];
  }
}
</style>
