<template>
  <VcChip v-if="isDigital" class="in-stock" :size="size" variant="outline-dark" color="info" rounded>
    <VcIcon name="cloud" variant="solid" />

    {{ $t("common.labels.digital_product") }}
  </VcChip>

  <VcChip
    v-else-if="isInStock"
    :class="['in-stock', { 'in-stock--low': isLowStock }]"
    :size="size"
    variant="outline-dark"
    :color="isLowStock ? 'warning' : 'success'"
    rounded
    :title="$t('common.labels.in_stock')"
  >
    <VcIcon name="cube" variant="solid" />

    <span class="in-stock__count">
      <template v-if="isLowStock">
        {{ $t("shared.catalog.in_stock.low_stock", { quantity: inStockQuantityLabel }) }}
      </template>

      <template v-else>
        {{ quantity ? inStockQuantityLabel : $t("common.labels.in_stock") }}
      </template>
    </span>
  </VcChip>

  <VcChip
    v-else
    class="in-stock"
    :size="size"
    variant="outline-dark"
    color="danger"
    rounded
    :title="
      !isAvailable ? $t('common.messages.product_no_longer_available') : $t('common.messages.product_out_of_stock')
    "
  >
    <VcIcon name="cube" variant="solid" />

    <span class="in-stock__count">0</span>
  </VcChip>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { MAX_DISPLAY_IN_STOCK_QUANTITY } from "@/core/constants";
import { LOW_STOCK_THRESHOLD } from "@/shared/catalog/constants/product";

interface IProps {
  isInStock?: boolean;
  isAvailable?: boolean;
  isDigital?: boolean;
  quantity?: number | null;
  size?: VcChipSizeType;
  textEnabled?: boolean;
  /** Mark a low count as a warning that reads "Low stock: N"; without it a low count reads as any other. */
  flagLowStock?: boolean;
}

const props = withDefaults(defineProps<IProps>(), {
  isAvailable: true,
  quantity: null,
  size: "sm",
  textEnabled: true,
});

const isLowStock = computed(() => props.flagLowStock && !!props.quantity && props.quantity <= LOW_STOCK_THRESHOLD);

const inStockQuantityLabel = computed<string>(() =>
  props.quantity && props.quantity > MAX_DISPLAY_IN_STOCK_QUANTITY
    ? `${MAX_DISPLAY_IN_STOCK_QUANTITY}+`
    : props.quantity!.toString(),
);
</script>

<style lang="scss">
.in-stock {
  &__count {
    @apply inline-block min-w-3 text-center;
  }
}
</style>
