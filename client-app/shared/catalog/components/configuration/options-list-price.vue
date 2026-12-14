<template>
  <span class="options-list-price">
    <span v-if="isIncluded" class="options-list-price__included">
      {{ $t("shared.catalog.product_details.product_configuration.options_list.included") }}
    </span>

    <template v-else>
      <i18n-t
        keypath="shared.catalog.product_details.product_configuration.options_list.extra_price"
        tag="span"
        scope="global"
        class="options-list-price__actual"
      >
        <template #price>
          <VcPriceDisplay :value="option.salePrice" />
        </template>
      </i18n-t>

      <VcPriceDisplay v-if="hasListPrice" class="options-list-price__list" :value="option.listPrice" />
    </template>
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { shouldUseActualPrice } from "@/ui-kit/utilities";
import { isOptionIncluded } from "../../utilities/configurationOptions";
import type { OptionType } from "../../utilities/configurationOptions";

interface IProps {
  option: OptionType;
}

const props = defineProps<IProps>();

const isIncluded = computed(() => isOptionIncluded(props.option));
const hasListPrice = computed(() => shouldUseActualPrice(props.option.listPrice, props.option.salePrice));
</script>

<style lang="scss">
.options-list-price {
  @apply inline-flex flex-wrap items-baseline gap-x-1.5 text-sm text-neutral-950;

  &__included {
    @apply text-neutral-700;
  }

  &__actual {
    @apply font-bold;
  }

  &__list {
    @apply text-xs line-through text-neutral-700;
  }
}
</style>
