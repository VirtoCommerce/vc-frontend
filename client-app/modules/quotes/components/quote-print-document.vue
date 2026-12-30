<template>
  <PrintDocument
    class="quote-print-document"
    :title="$t('quote_details.print.title')"
    :number="quote.number"
    :fields="fields"
    :billing-address="billingAddress"
    :shipping-address="shippingAddress"
    :groups="groups"
    :totals="totals"
    :notes="notes"
  />
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { getLineItemProperties } from "@/core/utilities";
import { PrintDocument, usePrintDocumentTotals } from "@/shared/common";
import { useQuoteItemTotal } from "../composables/useQuoteItemTotal";
import type { QuoteAddressType, QuoteItemType, QuoteType } from "../api/graphql/types";
import type { PreparedLineItemType } from "@/core/types";
import type { PrintDocumentNoteType } from "@/shared/common";

interface IProps {
  quote: QuoteType;
  billingAddress?: QuoteAddressType;
  shippingAddress?: QuoteAddressType;
}

const props = defineProps<IProps>();

const { t, d } = useI18n();
const { getQuoteItemTotal } = useQuoteItemTotal();
const { getTotals } = usePrintDocumentTotals();

const fields = computed(() => [
  { label: t("quote_details.print.number"), value: props.quote.number },
  { label: t("quote_details.print.date"), value: d(props.quote.createdDate, "short") },
  {
    label: t("quote_details.print.valid_until"),
    value: props.quote.expirationDate ? d(props.quote.expirationDate, "short") : "",
  },
  { label: t("quote_details.status"), value: props.quote.status ?? "" },
]);

const groups = computed(() => [{ id: "items", items: props.quote.items.map(toPrintItem) }]);

const totals = computed(() => {
  const total = props.quote.totals?.grandTotalInclTax;

  return getTotals({
    subTotal: props.quote.totals?.subTotalExlTax,
    discountTotal: props.quote.totals?.discountTotal,
    shipping: props.quote.totals?.shippingTotal,
    tax: props.quote.totals?.taxTotal,
    total,
    totalLabel: t("quote_details.print.total", { currency: total?.currency.code }),
  });
});

const notes = computed<PrintDocumentNoteType[]>(() => [
  ...(props.quote.comment ? [{ label: t("quote_details.comment"), text: props.quote.comment }] : []),
  { text: t("quote_details.print.note") },
]);

// The quoted tier is the item's price and quantity; the list price stays to show the difference.
function toPrintItem(item: QuoteItemType): PreparedLineItemType {
  return {
    id: item.id,
    name: item.name,
    sku: item.sku,
    quantity: item.selectedTierPrice?.quantity,
    properties: getLineItemProperties(item.product),
    configurationItems: item.configurationItems ?? undefined,
    listPrice: item.listPrice,
    actualPrice: item.selectedTierPrice?.price,
    extendedPrice: getQuoteItemTotal(item),
  };
}
</script>
