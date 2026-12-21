<template>
  <section v-if="hasParties" class="print-document-parties" data-test-id="print-document-parties-section">
    <div v-if="billingAddress" class="print-document-parties__party">
      <VcTypography tag="h2" class="print-document-parties__label">
        {{ $t("shared.print_document.bill_to") }}
      </VcTypography>

      <PrintDocumentAddress :address="billingAddress" />
    </div>

    <div v-if="shippingAddress" class="print-document-parties__party">
      <VcTypography tag="h2" class="print-document-parties__label">
        {{ shippingAddressLabel ?? $t("shared.print_document.ship_to") }}
      </VcTypography>

      <PrintDocumentAddress :address="shippingAddress" />
    </div>

    <div v-if="terms.length" class="print-document-parties__party">
      <VcTypography tag="h2" class="print-document-parties__label">
        {{ $t("shared.print_document.shipping_and_payment") }}
      </VcTypography>

      <dl class="print-document-parties__terms">
        <template v-for="term in terms" :key="term.label">
          <dt class="print-document-parties__term-label">{{ term.label }}</dt>

          <dd>{{ term.value }}</dd>
        </template>
      </dl>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import PrintDocumentAddress from "./print-document-address.vue";
import type { PrintDocumentFieldType } from "../types";
import type { AnyAddressType } from "@/core/types";

interface IProps {
  billingAddress?: AnyAddressType;
  shippingAddress?: AnyAddressType;
  /** Replaces "Ship to", for a pickup point. */
  shippingAddressLabel?: string;
  shippingMethod?: string;
  paymentMethod?: string;
}

const props = defineProps<IProps>();

const { t } = useI18n();

const terms = computed(() =>
  [
    { label: t("shared.print_document.ship_via"), value: props.shippingMethod },
    { label: t("shared.print_document.payment"), value: props.paymentMethod },
  ].filter((term): term is PrintDocumentFieldType => !!term.value),
);

const hasParties = computed(() => !!props.billingAddress || !!props.shippingAddress || terms.value.length > 0);
</script>

<style lang="scss">
.print-document-parties {
  @apply grid grid-cols-3 gap-x-5 mb-5 break-inside-avoid;

  &__party {
    @apply pt-1.5 border-t border-neutral-950;
  }

  &__label {
    --vc-typography-font-size: theme("fontSize.xxs");
    --vc-typography-font-weight: theme("fontWeight.bold");
    --vc-typography-color: theme("colors.neutral.600");
    --vc-typography-letter-spacing: theme("letterSpacing.wider");

    @apply mb-1;
  }

  &__terms {
    @apply flex flex-col gap-0.5;
  }

  &__term-label {
    @apply text-neutral-600;
  }
}
</style>
