<template>
  <dl v-if="base && options" class="configuration-price-breakdown" data-test-id="configuration-price-breakdown">
    <VcLoaderOverlay v-if="loading" />

    <div class="configuration-price-breakdown__row">
      <dt>{{ $t("shared.catalog.product_details.product_configuration.price_breakdown.base") }}</dt>

      <dd><VcPriceDisplay :value="base" data-test-id="configuration-base-price" /></dd>
    </div>

    <div class="configuration-price-breakdown__row">
      <dt>{{ $t("shared.catalog.product_details.product_configuration.price_breakdown.options") }}</dt>

      <dd>
        {{ options.amount > 0 ? "+" : "" }}
        <VcPriceDisplay :value="options" data-test-id="configuration-options-price" />
      </dd>
    </div>

    <div v-if="discount" class="configuration-price-breakdown__row">
      <dt>{{ $t("common.labels.discount") }}</dt>

      <dd>
        {{ discount.amount > 0 ? "-" : "" }}
        <VcPriceDisplay :value="discount" data-test-id="configuration-discount" />
      </dd>
    </div>
  </dl>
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

const discount = computed(() => configuredLineItem.value?.discountAmount);
</script>

<style lang="scss">
.configuration-price-breakdown {
  @apply relative border-b border-neutral-200 pb-2 text-base;

  &__row {
    @apply flex justify-between gap-2;
  }
}
</style>
