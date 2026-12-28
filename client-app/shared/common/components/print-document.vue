<template>
  <article class="print-document">
    <header class="print-document__head">
      <div class="print-document__seller">
        <VcImage v-if="logoUrl" :src="logoUrl" alt="" class="print-document__logo" />

        <p v-if="storeName" class="print-document__store">{{ storeName }}</p>

        <p v-if="contactPhone" class="print-document__phone">{{ contactPhone }}</p>
      </div>

      <div class="print-document__id">
        <VcTypography tag="h1" variant="base" class="print-document__title">{{ title }}</VcTypography>

        <dl class="print-document__fields">
          <template v-for="field in filledFields" :key="field.label">
            <dt class="print-document__field-label" data-test-id="print-document-field-label">{{ field.label }}</dt>

            <dd class="print-document__field-value">{{ field.value }}</dd>
          </template>
        </dl>
      </div>
    </header>

    <PrintDocumentParties
      :billing-address="billingAddress"
      :shipping-address="shippingAddress"
      :shipping-address-label="shippingAddressLabel"
      :shipping-method="shippingMethod"
      :payment-method="paymentMethod"
    />

    <table class="print-document__items">
      <colgroup>
        <col class="print-document__col print-document__col--index" />

        <col />

        <col class="print-document__col print-document__col--price" />

        <col class="print-document__col print-document__col--quantity" />

        <col class="print-document__col print-document__col--price" />
      </colgroup>

      <thead>
        <tr>
          <th scope="col" class="print-document__heading">{{ $t("shared.print_document.index") }}</th>

          <th scope="col" class="print-document__heading">{{ $t("shared.print_document.item") }}</th>

          <th scope="col" class="print-document__heading print-document__heading--number">
            {{ $t("shared.print_document.unit_price") }}
          </th>

          <th scope="col" class="print-document__heading print-document__heading--number">
            {{ $t("shared.print_document.quantity") }}
          </th>

          <th scope="col" class="print-document__heading print-document__heading--number">
            {{ $t("shared.print_document.amount") }}
          </th>
        </tr>
      </thead>

      <tbody v-for="group in rowGroups" :key="group.id">
        <tr v-if="group.title" class="print-document__group">
          <th
            scope="rowgroup"
            colspan="5"
            class="print-document__group-title"
            data-test-id="print-document-group-title-label"
          >
            {{ group.title }}
          </th>
        </tr>

        <tr v-for="row in group.rows" :key="row.item.id" class="print-document__row">
          <td class="print-document__cell print-document__cell--index" data-test-id="print-document-item-index-label">
            {{ row.index }}
          </td>

          <td class="print-document__cell">
            <span class="print-document__name">{{ row.item.name }}</span>

            <span v-if="row.details.length" class="print-document__details">
              {{ row.details.join(DETAILS_SEPARATOR) }}
            </span>
          </td>

          <td class="print-document__cell print-document__cell--number">
            <VcPriceDisplay v-if="row.item.actualPrice" :value="row.item.actualPrice" />

            <span
              v-if="row.listPrice"
              class="print-document__list-price"
              data-test-id="print-document-list-price-label"
            >
              <VcPriceDisplay :value="row.listPrice" />
            </span>
          </td>

          <td
            class="print-document__cell print-document__cell--number"
            data-test-id="print-document-item-quantity-label"
          >
            <template v-if="row.item.quantity !== undefined">{{ $n(row.item.quantity) }}</template>
          </td>

          <td class="print-document__cell print-document__cell--number">
            <VcPriceDisplay v-if="row.item.extendedPrice" :value="row.item.extendedPrice" />

            <span
              v-if="row.listTotal"
              class="print-document__list-price"
              data-test-id="print-document-list-total-label"
            >
              <VcPriceDisplay :value="row.listTotal" />
            </span>
          </td>
        </tr>
      </tbody>
    </table>

    <section class="print-document__end">
      <div class="print-document__notes">
        <div v-for="note in notes" :key="note.text" class="print-document__note">
          <VcTypography v-if="note.label" tag="h2" variant="base" class="print-document__note-label">
            {{ note.label }}
          </VcTypography>

          <p class="print-document__note-text" :class="{ 'print-document__note-text--plain': !note.label }">
            {{ note.text }}
          </p>
        </div>
      </div>

      <table class="print-document__totals">
        <tbody>
          <tr
            v-for="total in totals"
            :key="total.id"
            class="print-document__total"
            data-test-id="print-document-total-section"
            :class="{ 'print-document__total--grand': total.grand }"
          >
            <th scope="row" class="print-document__total-cell print-document__total-cell--label">{{ total.label }}</th>

            <td class="print-document__total-cell print-document__total-cell--value">
              <template v-if="total.value">
                <template v-if="total.deducted">&minus;</template>

                <VcPriceDisplay :value="total.value" />
              </template>

              <template v-else>{{ total.text }}</template>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  </article>
</template>

<script setup lang="ts">
import { useHead } from "@unhead/vue";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { PRINT_DOCUMENT_ATTRIBUTE, useBrandProfile, usePrintPageFooter, useWhiteLabeling } from "@/core/composables";
import { CONFIGURABLE_SECTION_TYPES } from "@/shared/catalog/constants/configurableProducts";
import { usePrintDate } from "../composables/usePrintDocumentGroups";
import PrintDocumentParties from "./print-document-parties.vue";
import type {
  PrintDocumentFieldType,
  PrintDocumentItemGroupType,
  PrintDocumentNoteType,
  PrintDocumentTotalType,
} from "../types";
import type { MoneyType } from "@/core/api/graphql/types";
import type { AnyAddressType, PreparedLineItemType } from "@/core/types";

interface IProps {
  /** The document type, such as "Order confirmation". */
  title: string;
  /** The document number, printed with the title in the sheet's footer. */
  number?: string;
  /** Number, dates and status under the title. A field without a value is left out. */
  fields?: PrintDocumentFieldType[];
  billingAddress?: AnyAddressType;
  shippingAddress?: AnyAddressType;
  /** Replaces "Ship to", for a pickup point. */
  shippingAddressLabel?: string;
  shippingMethod?: string;
  paymentMethod?: string;
  groups: PrintDocumentItemGroupType[];
  totals: PrintDocumentTotalType[];
  notes?: PrintDocumentNoteType[];
}

const props = withDefaults(defineProps<IProps>(), {
  fields: () => [],
  notes: () => [],
});

const DETAILS_SEPARATOR = " · ";

const { t, d } = useI18n();
const { storeName, contactPhone } = useBrandProfile();
// The same logo the page header prints, so a document matches the rest of the store's printouts.
const { logoUrl } = useWhiteLabeling();
const now = usePrintDate();

const filledFields = computed(() => props.fields.filter((field) => !!field.value));

const rowGroups = computed(() => {
  let index = 0;

  return props.groups
    .filter((group) => group.items.length > 0)
    .map((group) => ({
      id: group.id,
      title: group.title,
      rows: group.items.map((item) => ({
        index: ++index,
        item,
        details: getDetails(item),
        // The amounts before the item's own discount: the subtotal is the sum of these.
        listPrice: getUndiscounted(item.listPrice, item.actualPrice),
        listTotal: getUndiscounted(item.listTotal, item.extendedPrice),
      })),
    }));
});

const footerText = computed(() =>
  [
    storeName.value,
    props.number ? t("shared.print_document.document", { title: props.title, number: props.number }) : props.title,
    t("shared.print_document.printed", { date: d(now.value, "short") }),
  ]
    .filter(Boolean)
    .join(DETAILS_SEPARATOR),
);

usePrintPageFooter(footerText);

// The page's own header and footer step aside on paper: the document carries the seller and the number itself.
useHead({ htmlAttrs: { [PRINT_DOCUMENT_ATTRIBUTE]: "" } });

function getDetails(item: PreparedLineItemType): string[] {
  const sku = item.sku ? [t("shared.print_document.detail", { label: t("common.labels.sku"), value: item.sku })] : [];

  // The values are already formatted for display.
  const properties = (item.properties ?? [])
    .map((property) => ({ label: property.label || property.name, value: String(property.value ?? "") }))
    .filter((property) => !!property.value)
    .map((property) => t("shared.print_document.detail", property));

  const configuration = (item.configurationItems ?? [])
    .map((configurationItem) => ({
      label: configurationItem.configurationSection?.name,
      value: getConfigurationText(configurationItem),
    }))
    .filter((configurationItem) => !!configurationItem.value)
    .map((configurationItem) =>
      configurationItem.label ? t("shared.print_document.detail", configurationItem) : configurationItem.value,
    );

  return [...sku, ...properties, ...configuration];
}

function getConfigurationText(configurationItem: NonNullable<PreparedLineItemType["configurationItems"]>[number]) {
  switch (configurationItem.type) {
    case CONFIGURABLE_SECTION_TYPES.text:
      return configurationItem.customText ?? "";
    case CONFIGURABLE_SECTION_TYPES.product:
      return configurationItem.name ?? "";
    case CONFIGURABLE_SECTION_TYPES.file:
      return (configurationItem.files ?? [])
        .map((file) => file?.name)
        .filter(Boolean)
        .join(", ");
    default:
      return "";
  }
}

function getUndiscounted(list: MoneyType | undefined, actual: MoneyType | undefined): MoneyType | undefined {
  return list && actual && list.amount !== actual.amount ? list : undefined;
}
</script>

<style lang="scss">
.print-document {
  $grand: "";

  @apply hidden text-xs text-neutral-950 tabular-nums;

  @media print {
    @apply block;
  }

  &__head {
    @apply flex items-start justify-between gap-6 mb-4 pb-2.5 border-b-2 border-primary;
  }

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

  &__items {
    @apply w-full table-fixed;
  }

  &__col {
    &--index {
      @apply w-7;
    }

    &--price {
      @apply w-24;
    }

    &--quantity {
      @apply w-20;
    }
  }

  &__heading {
    @apply pb-1 border-b border-neutral-950 text-start text-xxs font-bold uppercase tracking-wider;

    & + & {
      @apply ps-2;
    }

    &--number {
      @apply text-end whitespace-nowrap;
    }
  }

  &__group {
    @apply break-inside-avoid break-after-avoid;
  }

  &__group-title {
    @apply pt-2.5 pb-1 text-start text-xxs font-bold uppercase tracking-wider text-neutral-600;
  }

  &__row {
    @apply break-inside-avoid;
  }

  &__cell {
    @apply py-1.5 border-b border-neutral-200 align-top;

    word-break: break-word;

    & + & {
      @apply ps-2;
    }

    &--index {
      @apply text-neutral-600;
    }

    &--number {
      @apply text-end whitespace-nowrap;
    }
  }

  &__name {
    @apply block font-bold;
  }

  &__details {
    @apply block mt-0.5 text-xxs text-neutral-600;
  }

  &__list-price {
    @apply block text-xxs text-neutral-600 line-through;
  }

  &__end {
    @apply flex items-start justify-between gap-6 mt-2.5 break-inside-avoid;
  }

  &__notes {
    @apply flex flex-1 flex-col gap-1.5 max-w-sm;
  }

  &__note-label {
    --vc-typography-font-size: theme("fontSize.xxs");
    --vc-typography-font-weight: theme("fontWeight.bold");
    --vc-typography-color: theme("colors.neutral.600");
    --vc-typography-text-transform: uppercase;

    @apply mb-1 tracking-wider;
  }

  &__note-text {
    &--plain {
      @apply text-neutral-600;
    }
  }

  &__totals {
    @apply min-w-64;
  }

  &__total {
    &--grand {
      $grand: &;

      @apply border-t border-b-[3px] border-double border-neutral-950 text-sm font-black;
    }
  }

  &__total-cell {
    @apply py-0.5 whitespace-nowrap;

    #{$grand} & {
      @apply pt-1.5 pb-1;
    }

    &--label {
      @apply pe-4 text-start;

      font-weight: inherit;
    }

    &--value {
      @apply text-end;
    }
  }
}
</style>
