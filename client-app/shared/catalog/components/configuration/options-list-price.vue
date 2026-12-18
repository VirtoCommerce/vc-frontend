<template>
  <span class="options-list-price">
    <span v-if="isIncluded" class="options-list-price__included">
      {{ $t("shared.catalog.product_details.product_configuration.option_price.included") }}
    </span>

    <i18n-t
      v-else
      keypath="shared.catalog.product_details.product_configuration.option_price.extra_price"
      tag="span"
      scope="global"
      class="options-list-price__extra"
    >
      <template #price>
        <VcProductPrice single-line :actual-price="actualPrice" :list-price="listPrice" />
      </template>
    </i18n-t>

    <span v-if="quantity > 1" class="options-list-price__quantity">
      {{ $t("shared.catalog.product_details.product_configuration.option_price.quantity", { count: quantity }) }}
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import {
  getOptionActualPrice,
  getOptionListPrice,
  getOptionQuantity,
  isOptionIncluded,
} from "../../utilities/configurationOptions";
import type { OptionType } from "../../utilities/configurationOptions";

interface IProps {
  option: OptionType;
}

const props = defineProps<IProps>();

const isIncluded = computed(() => isOptionIncluded(props.option));
const quantity = computed(() => getOptionQuantity(props.option));
const actualPrice = computed(() => getOptionActualPrice(props.option));
const listPrice = computed(() => getOptionListPrice(props.option));
</script>

<style lang="scss">
.options-list-price {
  --vc-product-price-font-size: theme("fontSize.sm");

  @apply inline-flex flex-wrap items-baseline gap-x-1.5 text-sm text-neutral-950;

  &__included {
    @apply text-neutral-700;
  }

  &__quantity {
    @apply text-neutral-700;
  }

  &__extra {
    @apply flex items-baseline;
  }
}
</style>
