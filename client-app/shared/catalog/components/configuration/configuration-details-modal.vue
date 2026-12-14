<template>
  <VcModal
    class="configuration-details-modal"
    :title="$t('shared.catalog.product_details.product_configuration.details.title')"
    hide-actions
    is-mobile-fullscreen
    scrollable
    @close="$emit('close')"
  >
    <ProductConfigurationChecklist :product-id="productId" @navigate="$emit('close')" />
  </VcModal>
</template>

<script setup lang="ts">
import ProductConfigurationChecklist from "./product-configuration-checklist.vue";

interface IProps {
  productId: string;
}

interface IEmits {
  (event: "close"): void;
}

defineEmits<IEmits>();
defineProps<IProps>();
</script>
