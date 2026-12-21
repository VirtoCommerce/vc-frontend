<template>
  <article class="print-document">
    <header class="print-document__head">
      <div class="print-document__seller">
        <VcImage v-if="logoUrl" :src="logoUrl" alt="" class="print-document__logo" />

        <p v-if="storeName" class="print-document__store">{{ storeName }}</p>

        <p v-if="contactPhone" class="print-document__muted">{{ contactPhone }}</p>
      </div>

      <div class="print-document__id">
        <h1 class="print-document__title">{{ title }}</h1>

        <dl class="print-document__fields">
          <template v-for="field in filledFields" :key="field.label">
            <dt class="print-document__field-label" data-test-id="print-document-field-label">{{ field.label }}</dt>

            <dd class="print-document__field-value">{{ field.value }}</dd>
          </template>
        </dl>
      </div>
    </header>

    <section v-if="hasParties" class="print-document__parties" data-test-id="print-document-parties-section">
      <div v-if="billingAddress" class="print-document__party">
        <h2 class="print-document__label">{{ $t("shared.print_document.bill_to") }}</h2>

        <PrintDocumentAddress :address="billingAddress" />
      </div>

      <div v-if="shippingAddress" class="print-document__party">
        <h2 class="print-document__label">{{ shippingAddressLabel ?? $t("shared.print_document.ship_to") }}</h2>

        <PrintDocumentAddress :address="shippingAddress" />
      </div>

      <div v-if="terms.length" class="print-document__party">
        <h2 class="print-document__label">{{ $t("shared.print_document.shipping_and_payment") }}</h2>

        <p v-for="term in terms" :key="term.label" class="print-document__term">
          <span class="print-document__muted">{{ term.label }}</span>

          <span>{{ term.value }}</span>
        </p>
      </div>
    </section>

    <table class="print-document__items">
      <colgroup>
        <col class="print-document__col print-document__col--index" />

        <col />

        <col class="print-document__col print-document__col--price" />

        <col class="print-document__col print-document__col--quantity" />

        <col class="print-document__col print-document__col--price" />
      </colgroup>

      <thead class="print-document__items-head">
        <tr>
          <th scope="col" class="print-document__heading print-document__heading--index">#</th>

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
          <td colspan="5" class="print-document__group-title" data-test-id="print-document-group-title-cell">
            {{ group.title }}
          </td>
        </tr>

        <tr
          v-for="row in group.rows"
          :key="row.item.id"
          class="print-document__row"
          data-test-id="print-document-item-row"
        >
          <td class="print-document__cell print-document__cell--index" data-test-id="print-document-index-cell">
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

          <td class="print-document__cell print-document__cell--number">
            <template v-if="row.item.quantity !== undefined">{{ $n(row.item.quantity) }}</template>
          </td>

          <td class="print-document__cell print-document__cell--number">
            <VcPriceDisplay v-if="row.item.extendedPrice" :value="row.item.extendedPrice" />
          </td>
        </tr>
      </tbody>
    </table>

    <section class="print-document__end">
      <div class="print-document__notes">
        <div v-for="note in notes" :key="note.text" class="print-document__note">
          <h2 v-if="note.label" class="print-document__label">{{ note.label }}</h2>

          <p :class="{ 'print-document__muted': !note.label }">{{ note.text }}</p>
        </div>
      </div>

      <table class="print-document__totals">
        <tbody>
          <tr
            v-for="total in totals"
            :key="total.id"
            class="print-document__total"
            data-test-id="print-document-total-row"
            :class="{ 'print-document__total--grand': total.grand }"
          >
            <th scope="row" class="print-document__total-label">{{ total.label }}</th>

            <td class="print-document__total-value">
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
import { getPropertyValue } from "@/core/utilities";
import { CONFIGURABLE_SECTION_TYPES } from "@/shared/catalog/constants/configurableProducts";
import PrintDocumentAddress from "./print-document-address.vue";
import type {
  PrintDocumentFieldType,
  PrintDocumentItemGroupType,
  PrintDocumentNoteType,
  PrintDocumentTotalType,
} from "../types";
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
  /** Prints an item's list price under its unit price when the two differ, as a quote shows a discount. */
  withListPrice?: boolean;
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

const filledFields = computed(() => props.fields.filter((field) => !!field.value));

const terms = computed(() =>
  [
    { label: t("shared.print_document.ship_via"), value: props.shippingMethod },
    { label: t("shared.print_document.payment"), value: props.paymentMethod },
  ].filter((term): term is PrintDocumentFieldType => !!term.value),
);

const hasParties = computed(() => !!props.billingAddress || !!props.shippingAddress || terms.value.length > 0);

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
        listPrice: getListPrice(item),
      })),
    }));
});

const footerText = computed(() =>
  [
    storeName.value,
    [props.title, props.number].filter(Boolean).join(" "),
    t("shared.print_document.printed", { date: d(new Date(), "short") }),
  ]
    .filter(Boolean)
    .join(DETAILS_SEPARATOR),
);

usePrintPageFooter(footerText);

// The page's own header and footer step aside on paper: the document carries the seller and the number itself.
useHead({ htmlAttrs: { [PRINT_DOCUMENT_ATTRIBUTE]: "" } });

function getDetails(item: PreparedLineItemType): string[] {
  const sku = item.sku ? [t("shared.print_document.detail", { label: t("common.labels.sku"), value: item.sku })] : [];

  const properties = (item.properties ?? [])
    .map((property) => ({ label: property.label || property.name, value: getPropertyValue(property) }))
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

function getListPrice(item: PreparedLineItemType) {
  const { listPrice, actualPrice } = item;

  return props.withListPrice && listPrice && listPrice.amount !== actualPrice?.amount ? listPrice : undefined;
}
</script>

<style lang="scss">
.print-document {
  $grand: "";

  @apply hidden text-xs text-neutral-950;

  font-variant-numeric: tabular-nums;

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

  &__muted {
    @apply text-neutral-600;
  }

  &__id {
    @apply text-end;
  }

  &__title {
    @apply mb-1.5 text-2xl font-black uppercase tracking-wide;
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

  &__parties {
    @apply grid grid-cols-3 gap-x-5 mb-5 break-inside-avoid;
  }

  &__party {
    @apply pt-1.5 border-t border-neutral-950;
  }

  &__label {
    @apply mb-1 text-xxs font-bold uppercase tracking-wider text-neutral-600;
  }

  &__term {
    @apply flex flex-col;

    & + & {
      @apply mt-1;
    }
  }

  &__items {
    @apply w-full table-fixed border-collapse;
  }

  &__col {
    &--index {
      @apply w-7;
    }

    &--price {
      @apply w-24;
    }

    &--quantity {
      @apply w-12;
    }
  }

  // Repeats the column titles on every sheet a long table runs onto.
  &__items-head {
    display: table-header-group;
  }

  &__heading {
    @apply pb-1 border-b border-neutral-950 text-start text-xxs font-bold uppercase tracking-wider;

    & + & {
      @apply ps-2;
    }

    &--index {
      @apply text-neutral-600;
    }

    &--number {
      @apply text-end;
    }
  }

  &__group-title {
    @apply pt-2.5 pb-1 text-xxs font-bold uppercase tracking-wider text-neutral-600;
  }

  &__row {
    @apply break-inside-avoid;
  }

  &__cell {
    @apply py-1.5 border-b border-neutral-200 align-top;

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
    @apply flex-1 max-w-sm text-xs;
  }

  &__note {
    & + & {
      @apply mt-1.5;
    }
  }

  &__totals {
    @apply min-w-64 border-collapse;
  }

  &__total {
    &--grand {
      $grand: &;
    }
  }

  &__total-label,
  &__total-value {
    @apply py-0.5;

    #{$grand} & {
      @apply pt-1.5 pb-1 border-t border-b-[3px] border-double border-neutral-950 text-sm font-black;
    }
  }

  &__total-label {
    @apply pe-4 text-start font-normal whitespace-nowrap;
  }

  &__total-value {
    @apply text-end whitespace-nowrap;
  }
}
</style>
