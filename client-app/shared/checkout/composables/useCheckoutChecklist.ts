import { computed } from "vue";
import { ValidationErrorObjectType } from "@/core/enums";
import { useUser } from "@/shared/account";
import {
  getLineItemErrorsElementId,
  LOYALTY_VALIDATION_ALERT_ELEMENT_ID,
  PRODUCTS_SECTION_ELEMENT_ID,
  useFullCart,
} from "@/shared/cart";
import { usePayment } from "@/shared/payment/composables";
import { BOPIS_CODE } from "./useBopis";
import { useCheckout } from "./useCheckout";
import { useCheckoutSections } from "./useCheckoutSections";
import { useExternalCheckout } from "./useExternalCheckout";

export const CHECKOUT_FIELD_ELEMENT_IDS = {
  shippingAddress: "checkout-shipping-address",
  pickupPoint: "checkout-pickup-point",
  shippingMethod: "checkout-shipping-method",
  billingAddress: "checkout-billing-address",
  paymentMethod: "checkout-payment-method",
  paymentCard: "checkout-payment-card",
} as const;

export type CheckoutChecklistItemNameType =
  | "noItems"
  | "itemIssues"
  | "shippingAddress"
  | "pickupPoint"
  | "shippingMethod"
  | "billingAddress"
  | "paymentMethod"
  | "paymentCard"
  | "loyaltyIssues";

export type CheckoutChecklistItemType = {
  name: CheckoutChecklistItemNameType;
  targetId: string;
};

/** What the single-page checkout still misses before the order can be placed, in page order. */
export function useCheckoutChecklist() {
  const { isAuthenticated } = useUser();
  const {
    cart,
    shipment,
    payment,
    selectedLineItems,
    availableShippingMethods,
    hasOnlyUnselectedLineItems,
    hasValidationErrors,
    hasLoyaltyValidationErrors,
  } = useFullCart();
  const {
    initialized,
    canPayFromCart,
    isValidShipment,
    isValidDeliveryAddress,
    isValidShipmentMethod,
    isValidBillingAddress,
    isValidPaymentMethod,
  } = useCheckout();
  const { isExternalCheckout } = useExternalCheckout();
  const { isSinglePageCheckout, isShippingSectionVisible, isPaymentSectionVisible } = useCheckoutSections();
  const { isCanFinalizePayment } = usePayment();

  const isPickup = computed(
    () =>
      shipment.value?.shipmentMethodCode === BOPIS_CODE ||
      (availableShippingMethods.value.length === 1 && availableShippingMethods.value[0].code === BOPIS_CODE),
  );

  // The payment section asks for a billing address of its own as soon as pickup is the only method,
  // while the checkout treats it as missing only after pickup is saved to the cart
  const hasBillingAddress = computed(() =>
    isPickup.value ? !!payment.value?.billingAddress : isValidBillingAddress.value,
  );

  const itemIssuesTargetId = computed(() => {
    const lineItemWithErrors = selectedLineItems.value.find((item) =>
      cart.value?.validationErrors?.some(
        (error) => error.objectType === ValidationErrorObjectType.LineItem && error.objectId === item.id,
      ),
    );

    return lineItemWithErrors ? getLineItemErrorsElementId(lineItemWithErrors.id) : PRODUCTS_SECTION_ELEMENT_ID;
  });

  const missingShipping = computed<CheckoutChecklistItemType[]>(() => {
    if (!isShippingSectionVisible.value) {
      return [];
    }

    if (isPickup.value) {
      return isValidShipment.value ? [] : [getFieldItem("pickupPoint")];
    }

    return [
      ...(isValidDeliveryAddress.value ? [] : [getFieldItem("shippingAddress")]),
      ...(isValidShipmentMethod.value ? [] : [getFieldItem("shippingMethod")]),
    ];
  });

  const missingPayment = computed<CheckoutChecklistItemType[]>(() => {
    if (!isPaymentSectionVisible.value) {
      return [];
    }

    const isCardMissing = isAuthenticated.value && canPayFromCart.value && !isCanFinalizePayment.value;

    return [
      ...(hasBillingAddress.value ? [] : [getFieldItem("billingAddress")]),
      ...(isValidPaymentMethod.value ? [] : [getFieldItem("paymentMethod")]),
      ...(isCardMissing ? [getFieldItem("paymentCard")] : []),
    ];
  });

  const items = computed<CheckoutChecklistItemType[]>(() => {
    // Before the checkout has set its defaults, fields it is about to fill in would show as missing
    if (!isSinglePageCheckout.value || isExternalCheckout.value || !initialized.value) {
      return [];
    }

    if (hasOnlyUnselectedLineItems.value) {
      return [{ name: "noItems", targetId: PRODUCTS_SECTION_ELEMENT_ID }];
    }

    return [
      ...(hasValidationErrors.value ? [{ name: "itemIssues" as const, targetId: itemIssuesTargetId.value }] : []),
      ...missingShipping.value,
      ...missingPayment.value,
      ...(hasLoyaltyValidationErrors.value
        ? [{ name: "loyaltyIssues" as const, targetId: LOYALTY_VALIDATION_ALERT_ELEMENT_ID }]
        : []),
    ];
  });

  return { items };
}

function getFieldItem(name: keyof typeof CHECKOUT_FIELD_ELEMENT_IDS): CheckoutChecklistItemType {
  return { name, targetId: CHECKOUT_FIELD_ELEMENT_IDS[name] };
}
