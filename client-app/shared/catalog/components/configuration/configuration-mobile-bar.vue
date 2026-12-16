<template>
  <div class="configuration-mobile-bar">
    <Transition name="slide-fade-bottom">
      <section
        v-if="hasSections && isDetailsOpen"
        ref="panel"
        class="configuration-mobile-bar__panel"
        :aria-labelledby="detailsTitleId"
        data-test-id="configuration-details"
      >
        <div class="configuration-mobile-bar__panel-header">
          <VcTypography :id="detailsTitleId" tag="h2" variant="h5" text-transform="none">
            {{ $t("shared.catalog.product_details.product_configuration.details.title") }}
          </VcTypography>

          <VcButton
            ref="closeButton"
            :aria-label="$t('common.buttons.close')"
            icon="x"
            size="xs"
            color="neutral"
            variant="ghost"
            data-test-id="configuration-details-close"
            @click="closeDetails"
          />
        </div>

        <VcScrollbar vertical class="configuration-mobile-bar__panel-body">
          <ConfigurationPriceBreakdown
            class="configuration-mobile-bar__breakdown"
            :product-id="product.id"
            :base-price="product.price"
          />

          <ProductConfigurationChecklist :product-id="product.id" @navigate="isDetailsOpen = false" />
        </VcScrollbar>
      </section>
    </Transition>

    <div v-if="hasSections" class="configuration-mobile-bar__status-row">
      <output
        :class="['configuration-mobile-bar__status', { 'configuration-mobile-bar__status--ready': isReady }]"
        data-test-id="configuration-status"
      >
        <VcIcon :name="isReady ? 'circle-check' : 'circle-alert'" size="sm" aria-hidden="true" />

        <span>{{ statusText }}</span>
      </output>

      <VcButton
        v-if="!isDetailsOpen"
        ref="detailsButton"
        color="secondary"
        variant="ghost"
        size="xs"
        data-test-id="configuration-details-button"
        @click="openDetails"
      >
        {{ $t("shared.catalog.product_details.product_configuration.details.button") }}
      </VcButton>
    </div>

    <ProductPrice compact :product="product" :variations="variations" :template-layout="templateLayout" />
  </div>
</template>

<script setup lang="ts">
import { useEventListener } from "@vueuse/core";
import { computed, nextTick, ref, toRef, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { useConfigurationStatus } from "@/shared/catalog/composables";
import { useComponentId } from "@/ui-kit/composables";
import ProductPrice from "../product-price.vue";
import ConfigurationPriceBreakdown from "./configuration-price-breakdown.vue";
import ProductConfigurationChecklist from "./product-configuration-checklist.vue";
import type { Product } from "@/core/api/graphql/types";
import type { VcButton } from "@/ui-kit/components";

interface IProps {
  product: Product;
  variations?: Product[];
  templateLayout?: string;
}

const props = defineProps<IProps>();

const { t } = useI18n();
const productId = toRef(() => props.product.id);
const { requiredLeftCount, isReady, hasSections } = useConfigurationStatus(productId.value);

const detailsTitleId = `${useComponentId("configuration-mobile-bar")}-details-title`;
const detailsButton = useTemplateRef<InstanceType<typeof VcButton>>("detailsButton");
const closeButton = useTemplateRef<InstanceType<typeof VcButton>>("closeButton");
const panel = useTemplateRef<HTMLElement>("panel");

const isDetailsOpen = ref(false);

const statusText = computed(() =>
  isReady.value
    ? t("shared.catalog.product_details.product_configuration.status.ready")
    : t(
        "shared.catalog.product_details.product_configuration.status.required_left",
        { count: requiredLeftCount.value },
        requiredLeftCount.value,
      ),
);

// The button that had focus disappears on open and the panel on close, so focus moves to the control that replaces it.
async function openDetails(): Promise<void> {
  isDetailsOpen.value = true;
  await nextTick();
  closeButton.value?.focus();
}

async function closeDetails(): Promise<void> {
  isDetailsOpen.value = false;
  await nextTick();
  detailsButton.value?.focus();
}

useEventListener(panel, "keydown", (event: KeyboardEvent) => {
  if (event.key === "Escape") {
    void closeDetails();
  }
});
</script>

<style lang="scss">
.configuration-mobile-bar {
  &__panel {
    @apply mb-3 border-b border-neutral-200 pb-3;
  }

  &__panel-header {
    @apply mb-2 flex items-center justify-between gap-2;
  }

  &__panel-body {
    // Keeps the price and Add to cart in view while a long checklist scrolls.
    @apply max-h-[50vh];
  }

  &__breakdown {
    @apply mb-3;
  }

  &__status-row {
    @apply mb-2 flex items-center justify-between gap-2;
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
