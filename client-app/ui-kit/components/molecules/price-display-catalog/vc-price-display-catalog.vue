<template>
  <div :class="['vc-price-display-catalog', { 'vc-price-display-catalog--sign-last': !isSignFirst }]">
    <div class="vc-price-display-catalog__symbol">{{ value?.currency?.symbol }}</div>

    <div :class="{ 'vc-price-display-catalog__amount--old': isOldPrice }" class="vc-price-display-catalog__amount">
      {{ value?.formattedAmountWithoutCurrency ?? "N/A" }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";

interface IProps {
  value?: VcMoneyType;
  isOldPrice?: boolean;
}

const props = defineProps<IProps>();

if (import.meta.env.DEV) {
  // eslint-disable-next-line no-console
  console.warn("[VcPriceDisplayCatalog] This component is deprecated. Use VcPriceDisplay or VcProductPrice instead.");
}

const isSignFirst = computed<boolean>(
  () => (props.value?.formattedAmount.search(/\d/) && props.value?.formattedAmount.search(/\d/) > 0) || false,
);
</script>

<style lang="scss" src="./vc-price-display-catalog.scss"></style>
