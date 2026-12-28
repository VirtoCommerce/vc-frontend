<template>
  <header class="print-document-head">
    <div class="print-document-head__seller">
      <VcImage v-if="logoUrl" :src="logoUrl" alt="" class="print-document-head__logo" />

      <p v-if="storeName" class="print-document-head__store">{{ storeName }}</p>

      <p v-if="contactPhone" class="print-document-head__phone">{{ contactPhone }}</p>
    </div>

    <div class="print-document-head__id">
      <VcTypography v-if="title" tag="h1" variant="base" class="print-document-head__title">
        {{ title }}
      </VcTypography>

      <dl class="print-document-head__fields">
        <template v-for="field in filledFields" :key="field.label">
          <dt class="print-document-head__field-label" data-test-id="print-document-field-label">{{ field.label }}</dt>

          <dd class="print-document-head__field-value">{{ field.value }}</dd>
        </template>
      </dl>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useBrandProfile, useWhiteLabeling } from "@/core/composables";
import type { PrintDocumentFieldType } from "../types";

interface IProps {
  /** The document type, such as "Order confirmation". A page that prints its own heading leaves it out. */
  title?: string;
  /** Number, dates and status under the title. A field without a value is left out. */
  fields?: PrintDocumentFieldType[];
}

const props = withDefaults(defineProps<IProps>(), {
  fields: () => [],
});

const { storeName, contactPhone } = useBrandProfile();
const { logoUrl } = useWhiteLabeling();

const filledFields = computed(() => props.fields.filter((field) => !!field.value));
</script>

<style lang="scss">
.print-document-head {
  @apply flex items-start justify-between gap-6 mb-4 pb-2.5 border-b-2 border-primary text-xs text-neutral-950 tabular-nums;

  &__logo {
    @apply h-9 w-auto;
  }

  &__store {
    @apply mt-1.5 font-bold;
  }

  &__phone {
    @apply text-neutral-600;
  }

  &__id {
    @apply text-end;
  }

  &__title {
    --vc-typography-font-size: theme("fontSize.2xl");
    --vc-typography-font-weight: theme("fontWeight.black");
    --vc-typography-text-transform: uppercase;

    @apply mb-1.5 font-heading leading-tight tracking-wide;
  }

  &__fields {
    @apply grid grid-cols-[auto_auto] justify-end gap-x-3 gap-y-0.5;
  }

  &__field-label {
    @apply text-xxs text-neutral-600 self-baseline;
  }

  &__field-value {
    @apply font-bold;
  }
}
</style>
