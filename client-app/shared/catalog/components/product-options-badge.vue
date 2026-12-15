<template>
  <VcBadge
    v-if="hasVariations || isConfigurable"
    class="product-options-badge"
    variant="soft"
    :color="isConfigurable ? 'info' : 'success'"
    size="sm"
    rounded
    :data-test-id="isConfigurable ? 'product-configurable-badge' : 'product-variants-badge'"
  >
    {{
      isConfigurable
        ? $t("shared.catalog.product_options_badge.configurable")
        : $t("shared.catalog.product_options_badge.variants")
    }}
  </VcBadge>
</template>

<script setup lang="ts">
interface IProps {
  hasVariations?: boolean;
  /** Wins over `hasVariations`, as the card's own button does: a configurable product is customized. */
  isConfigurable?: boolean;
}

defineProps<IProps>();
</script>
