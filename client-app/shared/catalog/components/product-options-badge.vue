<template>
  <VcBadge
    v-if="hasVariations || isConfigurable"
    :class="[
      'product-options-badge',
      hasVariations ? 'product-options-badge--variants' : 'product-options-badge--configurable',
    ]"
    variant="soft"
    :color="hasVariations ? 'success' : 'info'"
    :size="size"
    rounded
    :data-test-id="hasVariations ? 'product-variants-badge' : 'product-configurable-badge'"
  >
    {{
      hasVariations
        ? $t("shared.catalog.product_options_badge.variants")
        : $t("shared.catalog.product_options_badge.configurable")
    }}
  </VcBadge>
</template>

<script setup lang="ts">
interface IProps {
  hasVariations?: boolean;
  isConfigurable?: boolean;
  size?: VcBadgeSizeType;
}

withDefaults(defineProps<IProps>(), {
  size: "sm",
});
</script>
