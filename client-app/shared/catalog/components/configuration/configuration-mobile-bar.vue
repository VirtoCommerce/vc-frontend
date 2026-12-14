<template>
  <div class="configuration-mobile-bar">
    <div v-if="hasSections" class="configuration-mobile-bar__status-row">
      <div
        :class="['configuration-mobile-bar__status', { 'configuration-mobile-bar__status--ready': isReady }]"
        role="status"
        data-test-id="configuration-status"
      >
        <VcIcon :name="isReady ? 'circle-check' : 'circle-alert'" size="sm" aria-hidden="true" />

        <span>{{ statusText }}</span>
      </div>

      <VcButton
        class="configuration-mobile-bar__details"
        color="secondary"
        variant="ghost"
        size="xs"
        data-test-id="configuration-details-button"
        @click="openDetails"
      >
        {{ $t("shared.catalog.product_details.product_configuration.details.button") }}
      </VcButton>
    </div>

    <ProductPrice :product="product" :variations="variations" :template-layout="templateLayout" />
  </div>
</template>

<script setup lang="ts">
import { computed, toRef } from "vue";
import { useI18n } from "vue-i18n";
import { useConfigurationStatus } from "@/shared/catalog/composables";
import { useModal } from "@/shared/modal";
import ProductPrice from "../product-price.vue";
import ConfigurationDetailsModal from "./configuration-details-modal.vue";
import type { Product } from "@/core/api/graphql/types";

interface IProps {
  product: Product;
  variations?: Product[];
  templateLayout?: string;
}

const props = defineProps<IProps>();

const { t } = useI18n();
const { openModal } = useModal();
const productId = toRef(() => props.product.id);
const { requiredLeftCount, isReady, hasSections } = useConfigurationStatus(productId.value);

const statusText = computed(() =>
  isReady.value
    ? t("shared.catalog.product_details.product_configuration.status.ready")
    : t(
        "shared.catalog.product_details.product_configuration.status.required_left",
        { count: requiredLeftCount.value },
        requiredLeftCount.value,
      ),
);

function openDetails() {
  const closeModal = openModal({
    component: ConfigurationDetailsModal,
    props: {
      productId: productId.value,
      onClose: () => closeModal(),
    },
  });
}
</script>

<style lang="scss">
.configuration-mobile-bar {
  &__status-row {
    @apply mb-3 flex items-center justify-between gap-2;
  }

  &__status {
    --status-color: theme("colors.warning.800");
    --vc-icon-color: var(--status-color);

    @apply flex min-w-0 items-center gap-1.5 text-sm font-bold text-[--status-color];

    &--ready {
      --status-color: theme("colors.success.800");
    }
  }
}
</style>
