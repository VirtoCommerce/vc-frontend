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
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { BOPIS_CODE } from "@/shared/checkout/composables/useBopis";
import { useCheckout } from "@/shared/checkout/composables/useCheckout";
import {
  PENDING_AMOUNT,
  usePrintDate,
  usePrintDocumentGroups,
  usePrintDocumentTotals,
} from "@/shared/common/composables";
import { useFullCart } from "../composables";
import type { CartTotalType } from "@/core/api/graphql/types";
import type { PrintDocumentSumsType } from "@/shared/common/composables";
import type { PrintDocumentItemGroupType } from "@/shared/common/types";
import PrintDocument from "@/shared/common/components/print-document.vue";

const { t, d, n } = useI18n();
const { getTotals } = usePrintDocumentTotals();
const { getGroups } = usePrintDocumentGroups();
const { cart, selectedLineItems, allItemsAreDigital, shipment } = useFullCart();
const { deliveryAddress, billingAddress, shipmentMethod, paymentMethod } = useCheckout();
const now = usePrintDate();

const shippingAddress = computed(() => (allItemsAreDigital.value ? undefined : deliveryAddress.value));

const shippingAddressLabel = computed(() =>
  shipment.value?.shipmentMethodCode === BOPIS_CODE ? t("pages.account.order_details.bopis.pickup_address") : undefined,
);

const shippingMethodName = computed(() =>
  shipmentMethod.value && !allItemsAreDigital.value
    ? t(`common.methods.delivery_by_id.${shipmentMethod.value.id}`, shipmentMethod.value.name ?? "")
    : undefined,
);

const fields = computed(() => [
  { label: t("shared.print_document.cart.prepared"), value: d(now.value, "short") },
  { label: t("shared.print_document.cart.items"), value: n(selectedLineItems.value.length) },
  { label: t("shared.print_document.cart.currency"), value: cart.value?.currency.code ?? "" },
]);

const groups = computed<PrintDocumentItemGroupType[]>(() => [
  ...getGroups(selectedLineItems.value, cart.value?.currency.code),
  {
    id: "gifts",
    title: t("shared.checkout.accepted_gifts.title"),
    items: (cart.value?.gifts ?? []).map(({ id, name, quantity }) => ({ id, name, quantity })),
  },
]);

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
