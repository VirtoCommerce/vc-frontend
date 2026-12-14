<template>
  <i18n-t
    v-if="base && options"
    class="configuration-price-breakdown"
    keypath="shared.catalog.product_details.product_configuration.price_breakdown"
    tag="div"
    data-test-id="configuration-price-breakdown"
  >
    <template #base>
      <VcPriceDisplay class="configuration-price-breakdown__value" :value="base" />
    </template>

    <template #options>
      <VcPriceDisplay class="configuration-price-breakdown__value" :value="options" />
    </template>
  </i18n-t>
</template>

<script setup lang="ts">
import { computed, toRef } from "vue";
import { useI18n } from "vue-i18n";
import { useConfigurableProduct } from "@/shared/catalog/composables";
import type { PriceType } from "@/core/api/graphql/types";

interface IProps {
  productId: string;
  basePrice?: PriceType;
}

const props = defineProps<IProps>();

const { n } = useI18n();
const configurableProductId = toRef(props, "productId");
const { configuredLineItem } = useConfigurableProduct(configurableProductId.value);

const base = computed(() => props.basePrice?.actual);

// The server returns one price for the whole configuration, so the options part is what the base leaves of it.
const options = computed(() => {
  const total = configuredLineItem.value?.salePrice?.amount;
  const baseAmount = base.value?.amount;

  if (total === undefined || baseAmount === undefined) {
    return undefined;
  }

  return { formattedAmount: n(Math.max(total - baseAmount, 0), "currency") };
});
</script>

<style lang="scss">
.configuration-price-breakdown {
  @apply mt-1 text-end text-sm text-neutral-700;

  &__value {
    @apply font-bold text-neutral-950;
  }
}
</style>
