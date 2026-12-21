<template>
  <PrintDocument
    class="cart-print-document"
    :title="$t('shared.print_document.cart.title')"
    :fields="fields"
    :billing-address="billingAddress"
    :shipping-address="shippingAddress"
    :shipping-address-label="shippingAddressLabel"
    :shipping-method="shippingMethodName"
    :payment-method="paymentMethod?.name"
    :groups="groups"
    :totals="totals"
    :notes="notes"
  />
</template>

<script setup lang="ts">
import { useNow } from "@vueuse/core";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useThemeContext } from "@/core/composables";
import { prepareLineItems, splitLineItemsByCurrency, groupByVendor } from "@/core/utilities";
import { BOPIS_CODE } from "@/shared/checkout/composables/useBopis";
import { useCheckout } from "@/shared/checkout/composables/useCheckout";
import { PENDING_AMOUNT, usePrintDocumentTotals } from "@/shared/common/composables/usePrintDocumentTotals";
import { useFullCart } from "../composables";
import type { CartTotalType } from "@/core/api/graphql/types";
import type { PrintDocumentSumsType } from "@/shared/common/composables/usePrintDocumentTotals";
import type { PrintDocumentItemGroupType } from "@/shared/common/types";
import PrintDocument from "@/shared/common/components/print-document.vue";

// A tab left open overnight still prints today's date.
const NOW_INTERVAL = 60_000;

const { t, d, n } = useI18n();
const { themeContext } = useThemeContext();
const { getTotals } = usePrintDocumentTotals();
const { cart, selectedLineItems, allItemsAreDigital, shipment } = useFullCart();
const { deliveryAddress, billingAddress, shipmentMethod, paymentMethod } = useCheckout();
const now = useNow({ interval: NOW_INTERVAL });

const shippingAddress = computed(() => (allItemsAreDigital.value ? undefined : deliveryAddress.value));

const shippingAddressLabel = computed(() =>
  shipment.value?.shipmentMethodCode === BOPIS_CODE
    ? t("shared.checkout.shipping_details_section.labels.pickup_point")
    : undefined,
);

const shippingMethodName = computed(() =>
  shipmentMethod.value && !allItemsAreDigital.value
    ? t(`common.methods.delivery_by_id.${shipmentMethod.value.id}`)
    : undefined,
);

const itemsByCurrency = computed(() => splitLineItemsByCurrency(selectedLineItems.value, cart.value?.currency.code));

const fields = computed(() => [
  { label: t("shared.print_document.cart.prepared"), value: d(now.value, "short") },
  { label: t("shared.print_document.cart.items"), value: n(selectedLineItems.value.length) },
  { label: t("shared.print_document.cart.currency"), value: cart.value?.currency.code ?? "" },
]);

const groups = computed<PrintDocumentItemGroupType[]>(() => {
  const { mainCurrencyItems, otherCurrencyGroups } = itemsByCurrency.value;

  const mainGroups: PrintDocumentItemGroupType[] = themeContext.value?.settings?.line_items_group_by_vendor_enabled
    ? groupByVendor(mainCurrencyItems).map((group, index) => ({
        id: group.vendor?.id ?? `no-vendor-${index}`,
        title: t("common.labels.vendor_name", { name: group.vendor?.name ?? t("common.labels.not_available") }),
        items: prepareLineItems(group.items),
      }))
    : [{ id: "main", items: prepareLineItems(mainCurrencyItems) }];

  return [
    ...mainGroups,
    ...otherCurrencyGroups.map((group) => ({
      id: group.currencyCode,
      title: t("common.labels.products_in_currency", { currency: group.currencyCode }),
      items: prepareLineItems(group.items),
    })),
  ];
});

const cartTotals = computed(() => (cart.value?.cartTotals ?? []).filter((total): total is CartTotalType => !!total));

// Until a method is chosen, a zero means "not known yet", not "free".
const shipping = computed<PrintDocumentSumsType["shipping"]>(() => {
  if (allItemsAreDigital.value) {
    return undefined;
  }

  return shipment.value?.shipmentMethodCode ? cart.value?.shippingPrice : PENDING_AMOUNT;
});

// Tax is often only known once there is an address to ship to; a computed amount is printed as is.
const tax = computed<PrintDocumentSumsType["tax"]>(() => {
  const amount = cartTotals.value.find((total) => total.isDefaultTotalCurrency)?.taxTotal ?? cart.value?.taxTotal;

  return amount?.amount || deliveryAddress.value || allItemsAreDigital.value ? amount : PENDING_AMOUNT;
});

const totals = computed(() => {
  const defaultTotal = cartTotals.value.find((total) => total.isDefaultTotalCurrency);
  const total = defaultTotal?.total ?? cart.value?.total;

  return getTotals({
    subTotal: defaultTotal?.subTotal ?? cart.value?.subTotal,
    discountTotal: defaultTotal?.discountTotal ?? cart.value?.discountTotal,
    shipping: shipping.value,
    tax: tax.value,
    total,
    totalLabel: t("shared.print_document.cart.total", { currency: total?.currency.code }),
    otherTotals: cartTotals.value
      .filter(
        (cartTotal) => !cartTotal.isDefaultTotalCurrency && cartTotal.total.currency.code !== cart.value?.currency.code,
      )
      .map((cartTotal) => cartTotal.total),
  });
});

const notes = computed(() => [{ text: t("shared.print_document.cart.note") }]);
</script>
