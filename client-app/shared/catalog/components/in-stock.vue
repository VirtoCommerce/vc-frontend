<template>
  <VcChip v-if="isDigital" class="in-stock" :size="size" variant="outline-dark" color="info" rounded>
    <VcIcon name="cloud" variant="solid" />

    {{ $t("common.labels.digital_product") }}
  </VcChip>

  <VcChip
    v-else-if="isInStock"
    class="in-stock"
    :size="size"
    variant="outline-dark"
    :color="isLowStock ? 'warning' : 'success'"
    rounded
    :nowrap="false"
    :title="
      isLowStock || textEnabled || !quantity
        ? undefined
        : $t('shared.catalog.in_stock.in_stock', { quantity: inStockQuantityLabel })
    "
  >
    <VcIcon name="cube" variant="solid" />

    <span class="in-stock__count">
      <template v-if="isLowStock">
        {{ $t("shared.catalog.in_stock.low_stock", { quantity: inStockQuantityLabel }) }}
      </template>

      <template v-else-if="!quantity">
        {{ $t("common.labels.in_stock") }}
      </template>

      <template v-else-if="textEnabled">
        {{ $t("shared.catalog.in_stock.in_stock", { quantity: inStockQuantityLabel }) }}
      </template>

      <template v-else>
        <span aria-hidden="true">{{ inStockQuantityLabel }}</span>

        <span class="in-stock__spoken">
          {{ $t("shared.catalog.in_stock.in_stock", { quantity: inStockQuantityLabel }) }}
        </span>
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
import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { MAX_DISPLAY_IN_STOCK_QUANTITY } from "@/core/constants";
import { MODULE_XORDER_KEYS } from "@/core/constants/modules";
import { DEFAULT_LOW_STOCK_THRESHOLD } from "@/shared/catalog/constants/product";

interface IProps {
  isInStock?: boolean;
  isAvailable?: boolean;
  isDigital?: boolean;
  quantity?: number | null;
  size?: VcChipSizeType;
  /** Name a known count as "In stock: N"; without it the count stands alone, titled "In stock: N". */
  textEnabled?: boolean;
  /** Mark a low count as a warning that reads "Low stock: N"; without it a low count reads as any other. */
  showLowStock?: boolean;
}

const props = withDefaults(defineProps<IProps>(), {
  isAvailable: true,
  quantity: null,
  size: "sm",
  textEnabled: true,
});

const { getSettingValue } = useModuleSettings(MODULE_XORDER_KEYS.MODULE_ID);

const lowStockThreshold = computed(() => {
  const value = getSettingValue(MODULE_XORDER_KEYS.LOW_STOCK_THRESHOLD);

  return typeof value === "number" ? value : DEFAULT_LOW_STOCK_THRESHOLD;
});

const isLowStock = computed(() => props.showLowStock && !!props.quantity && props.quantity <= lowStockThreshold.value);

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

  // A bare count is only a number to the eye; a screen reader hears it named.
  &__spoken {
    @apply sr-only;
  }
}
</style>
