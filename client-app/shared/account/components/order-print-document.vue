<template>
  <PrintDocument
    class="order-print-document"
    :title="$t('shared.print_document.order.title')"
    :number="order.number"
    :fields="fields"
    :billing-address="billingAddress"
    :shipping-address="shippingAddress"
    :shipping-address-label="shippingAddressLabel"
    :shipping-method="shippingMethod"
    :payment-method="paymentMethodName"
    :groups="groups"
    :totals="totals"
    :notes="notes"
  />
</template>

<script setup lang="ts">
import { computed, toRef } from "vue";
import { useI18n } from "vue-i18n";
import { useThemeContext } from "@/core/composables";
import { prepareLineItems } from "@/core/utilities";
import { BOPIS_CODE } from "@/shared/checkout/composables/useBopis";
import { usePrintDocumentTotals } from "@/shared/common/composables/usePrintDocumentTotals";
import { useOrderView } from "../composables/useOrderView";
import type { CustomerOrderType, OrderTotalType } from "@/core/api/graphql/types";
import type { PrintDocumentItemGroupType, PrintDocumentNoteType } from "@/shared/common/types";
import PrintDocument from "@/shared/common/components/print-document.vue";

interface IProps {
  order: CustomerOrderType;
}

const props = defineProps<IProps>();

const { t, d } = useI18n();
const { themeContext } = useThemeContext();
const { getTotals } = usePrintDocumentTotals();
const {
  giftItems,
  mainCurrencyOrderItems,
  otherCurrencyOrderItemGroups,
  orderItemsGroupedByVendor,
  allItemsAreDigital,
  shipment,
  deliveryAddress,
  pickupLocation,
  billingAddress,
  shipmentMethodName,
  paymentMethodName,
  shipToTitle,
} = useOrderView(toRef(props, "order"));

const shippingAddress = computed(() =>
  allItemsAreDigital.value ? undefined : (deliveryAddress.value ?? pickupLocation.value?.address),
);

const shippingAddressLabel = computed(() =>
  shipment.value?.shipmentMethodCode === BOPIS_CODE ? shipToTitle.value : undefined,
);

const shippingMethod = computed(() =>
  allItemsAreDigital.value || !shipment.value ? undefined : shipmentMethodName.value,
);

const fields = computed(() => [
  { label: t("shared.print_document.order.number"), value: props.order.number },
  {
    label: t("shared.print_document.order.date"),
    value: props.order.createdDate ? d(props.order.createdDate, "short") : "",
  },
  { label: t("common.labels.status"), value: props.order.statusDisplayValue || props.order.status || "" },
  { label: t("common.labels.purchase_order_number"), value: props.order.purchaseOrderNumber ?? "" },
]);

const groups = computed<PrintDocumentItemGroupType[]>(() => {
  const mainGroups: PrintDocumentItemGroupType[] = themeContext.value?.settings?.line_items_group_by_vendor_enabled
    ? orderItemsGroupedByVendor.value.map((group, index) => ({
        id: group.vendor?.id ?? `no-vendor-${index}`,
        title: t("common.labels.vendor_name", { name: group.vendor?.name ?? t("common.labels.not_available") }),
        items: prepareLineItems(group.items),
      }))
    : [{ id: "main", items: prepareLineItems(mainCurrencyOrderItems.value) }];

  return [
    ...mainGroups,
    ...otherCurrencyOrderItemGroups.value.map((group) => ({
      id: group.currencyCode,
      title: t("common.labels.products_in_currency", { currency: group.currencyCode }),
      items: prepareLineItems(group.items),
    })),
    { id: "gifts", title: t("shared.checkout.accepted_gifts.title"), items: prepareLineItems(giftItems.value) },
  ];
});

const orderTotals = computed(() => (props.order.orderTotals ?? []).filter((total): total is OrderTotalType => !!total));

const totals = computed(() => {
  const defaultTotal = orderTotals.value.find((total) => total.isDefaultTotalCurrency);
  const total = defaultTotal?.total ?? props.order.total;

  return getTotals({
    subTotal: defaultTotal?.subTotal ?? props.order.subTotal,
    discountTotal: defaultTotal?.discountTotal ?? props.order.discountTotal,
    shipping: allItemsAreDigital.value ? undefined : props.order.shippingSubTotal,
    tax: defaultTotal?.taxTotal ?? props.order.taxTotal,
    total,
    totalLabel: t("shared.print_document.order.total", { currency: total?.currency.code }),
    otherTotals: orderTotals.value
      .filter(
        (orderTotal) =>
          !orderTotal.isDefaultTotalCurrency && orderTotal.total.currency.code !== props.order.currency?.code,
      )
      .map((orderTotal) => orderTotal.total),
  });
});

const notes = computed<PrintDocumentNoteType[]>(() =>
  props.order.comment ? [{ label: t("common.titles.order_comment"), text: props.order.comment }] : [],
);
</script>
