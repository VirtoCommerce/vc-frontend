import { createGlobalState, useDebounceFn } from "@vueuse/core";
import { omit } from "lodash-es";
import { computed, readonly, ref, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { createOrderFromCart as _createOrderFromCart } from "@/core/api/graphql";
import { useAnalytics, useHistoricalEvents, useThemeContext } from "@/core/composables";
import { AddressType, ProductType } from "@/core/enums";
import { globals } from "@/core/globals";
import { isEqualAddresses, Logger } from "@/core/utilities";
import { createSharedComposableByArgs } from "@/core/utilities/composables";
import { useCustomerAddresses, useUser } from "@/shared/account";
import { useFullCart, getLoyaltyValidationMessages, EXTENDED_DEBOUNCE_IN_MS } from "@/shared/cart";
import { useCurrentOrganizationAddresses } from "@/shared/company";
import { useModal } from "@/shared/modal";
import { useNotifications } from "@/shared/notification";
import { PaymentMethodGroupType, usePayment } from "@/shared/payment";
import { BOPIS_CODE } from "./useBopis";
import { useCheckoutGuards } from "./useCheckoutGuards";
import { createAddressFilterContext } from "./usePickupFilterContext";
import type {
  CartAddressType,
  CustomerOrderType,
  InputAddressType,
  InputPaymentType,
  MemberAddressType,
  PaymentMethodType,
} from "@/core/api/graphql/types";
import type { AnyAddressType, ISortInfo } from "@/core/types";
import AddOrUpdateAddressModal from "@/shared/account/components/add-or-update-address-modal.vue";
import SelectAddressModal from "@/shared/checkout/components/select-address-modal.vue";

const ADDRESSES_PER_PAGE = 6;

const useGlobalCheckout = createGlobalState(() => {
  const loading = ref(false);
  const initialized = ref(false);
  const billingAddressEqualsShipping = ref(true);
  const placedOrder = shallowRef<CustomerOrderType | null>(null);

  const commentChanging = ref(false);
  const _comment = ref<string>();

  const purchaseOrderNumberChanging = ref(false);
  const _purchaseOrderNumber = ref<string>();

  function clearState() {
    _comment.value = undefined;
  }
  return {
    loading,
    billingAddressEqualsShipping,
    placedOrder,
    commentChanging,
    _comment,
    purchaseOrderNumberChanging,
    _purchaseOrderNumber,
    initialized,
    clearState,
  };
});

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function _useCheckout(cartId?: string) {
  const { analytics } = useAnalytics();
  const { t, te } = useI18n();
  const route = useRoute();
  const notifications = useNotifications();
  const { openModal, closeModal } = useModal();
  const router = useRouter();
  const { user, isAuthenticated, isCorporateMember } = useUser();
  const {
    addresses: personalAddresses,
    loading: personalAddressesLoading,
    totalCount: personalAddressesTotalCount,
    page: personalAddressesPage,
    keyword: personalAddressesKeyword,
    filterCountryCodes: personalFilterCountryCodes,
    filterRegionIds: personalFilterRegionIds,
    filterCities: personalFilterCities,
    termFacets: personalTermFacets,
    sort: personalAddressesSort,
    addOrUpdateAddresses: addOrUpdatePersonalAddresses,
  } = useCustomerAddresses(
    ADDRESSES_PER_PAGE,
    computed(() => isAuthenticated.value && !isCorporateMember.value),
  );
  const {
    addresses: organizationsAddresses,
    loading: organizationAddressesLoading,
    totalCount: organizationAddressesTotalCount,
    page: organizationAddressesPage,
    keyword: organizationAddressesKeyword,
    filterCountryCodes: organizationFilterCountryCodes,
    filterRegionIds: organizationFilterRegionIds,
    filterCities: organizationFilterCities,
    termFacets: organizationTermFacets,
    sort: organizationAddressesSort,
    addOrUpdateAddresses: addOrUpdateOrganizationAddresses,
  } = useCurrentOrganizationAddresses(
    () => user.value.contact?.organizationId ?? "",
    ADDRESSES_PER_PAGE,
    computed(() => isAuthenticated.value && isCorporateMember.value),
  );

  const {
    refetch: refetchCart,
    cart,
    selectedLineItems,
    selectCartItems,
    shipment,
    payment,
    availableShippingMethods,
    availablePaymentMethods,
    hasValidationErrors,
    loyaltyValidationErrors,
    hasLoyaltyValidationErrors,
    allItemsAreDigital,
    updateShipment,
    removeShipment,
    updatePayment,
    changeComment,
    updatePurchaseOrderNumber,
  } = useFullCart();
  const {
    loading,
    billingAddressEqualsShipping,
    placedOrder,
    commentChanging,
    _comment,
    purchaseOrderNumberChanging,
    _purchaseOrderNumber,
    clearState: clearGlobalCheckoutState,
    initialized,
  } = useGlobalCheckout();
  const { canPlaceOrder } = useCheckoutGuards();
  const addressFilterContext = createAddressFilterContext({
    loading: computed(() =>
      isCorporateMember.value ? organizationAddressesLoading.value : personalAddressesLoading.value,
    ),
    termFacets: computed(() => (isCorporateMember.value ? organizationTermFacets.value : personalTermFacets.value)),
  });

  const { themeContext } = useThemeContext();
  const { pushHistoricalEvent } = useHistoricalEvents();
  const { finalizePayment, selectedSavedCardId } = usePayment();

  const deliveryAddress = computed(() => shipment.value?.deliveryAddress);
  const isShippingMethodBopis = computed(() => shipment.value?.shipmentMethodCode === BOPIS_CODE);

  const billingAddress = computed(() =>
    !allItemsAreDigital.value &&
    !isShippingMethodBopis.value &&
    billingAddressEqualsShipping.value &&
    deliveryAddress.value
      ? deliveryAddress.value
      : payment.value?.billingAddress,
  );
  const shipmentMethod = computed(() =>
    availableShippingMethods.value.find(
      (item) => item.id === shipment.value?.shipmentMethodCode + "_" + shipment.value?.shipmentMethodOption,
    ),
  );
  const paymentMethod = computed(() =>
    availablePaymentMethods.value.find((item) => item.code === payment.value?.paymentGatewayCode),
  );

  // Cart payment (paying the card from the cart during order placement) is only supported in
  // single-page checkout. Multistep checkout defers payment to the dedicated CheckoutPayment step
  // after the order is placed, so the cart-payment processor and card form must stay disabled there.
  const canPayFromCart = computed(
    () => !themeContext.value?.settings?.checkout_multistep_enabled && !!paymentMethod.value?.allowCartPayment,
  );

  const changeCommentDebounced = useDebounceFn(async (value: string) => {
    if (cart.value?.comment !== value) {
      await changeComment(value);
    }
    commentChanging.value = false;
  }, EXTENDED_DEBOUNCE_IN_MS);

  const updatePurchaseOrderNumberDebounced = useDebounceFn(async (value: string) => {
    if (cart.value?.purchaseOrderNumber !== value) {
      await updatePurchaseOrderNumber(value);
    }
    purchaseOrderNumberChanging.value = false;
  }, EXTENDED_DEBOUNCE_IN_MS);

  const comment = computed({
    get: () => _comment.value ?? cart.value?.comment ?? "",
    set: (value: string) => {
      commentChanging.value = true;
      _comment.value = value;
      void changeCommentDebounced((value ?? "").trim());
    },
  });

  const purchaseOrderNumber = computed({
    get: () => _purchaseOrderNumber.value ?? cart.value?.purchaseOrderNumber ?? "",
    set: (value: string) => {
      purchaseOrderNumberChanging.value = true;
      _purchaseOrderNumber.value = value;
      void updatePurchaseOrderNumberDebounced(value);
    },
  });

  const isValidDeliveryAddress = computed<boolean>(() => !!shipment.value?.deliveryAddress);
  const isValidBillingAddress = computed<boolean>(
    () =>
      (!allItemsAreDigital.value && !isShippingMethodBopis.value && billingAddressEqualsShipping.value) ||
      !!payment.value?.billingAddress,
  );
  const isValidShipmentMethod = computed<boolean>(() => !!shipment.value?.shipmentMethodCode);
  const isValidPaymentMethod = computed<boolean>(() => !!payment.value?.paymentGatewayCode);
  const isValidShipment = computed<boolean>(() => isValidDeliveryAddress.value && isValidShipmentMethod.value);
  const isValidPayment = computed<boolean>(() => isValidBillingAddress.value && isValidPaymentMethod.value);
  const isValidCheckout = computed<boolean>(() =>
    allItemsAreDigital.value
      ? isValidPayment.value && !hasValidationErrors.value
      : isValidShipment.value && isValidPayment.value && !hasValidationErrors.value,
  );

  const selectedPaymentMethodGroupType = computed<string | undefined>(() => {
    const paymentMethodCode = placedOrder.value?.inPayments[0].paymentMethod?.code ?? payment.value?.paymentGatewayCode;
    return availablePaymentMethods.value.find((item) => item.code === paymentMethodCode)?.paymentMethodGroupType;
  });

  const canPayNow = computed<boolean>(
    () =>
      isAuthenticated.value &&
      !!selectedPaymentMethodGroupType.value &&
      selectedPaymentMethodGroupType.value !== PaymentMethodGroupType[PaymentMethodGroupType.Manual],
  );

  const addresses = computed<AnyAddressType[]>(() => {
    return isCorporateMember.value ? organizationsAddresses.value : personalAddresses.value;
  });

  const isPurchaseOrderNumberEnabled = computed<boolean>(
    () =>
      !!selectedPaymentMethodGroupType.value &&
      selectedPaymentMethodGroupType.value === PaymentMethodGroupType[PaymentMethodGroupType.Manual],
  );

  const allOrderItemsAreDigital = computed(() =>
    placedOrder.value?.items?.every((item) => item.productType === ProductType.Digital),
  );

  async function setPaymentMethod(method: PaymentMethodType): Promise<void> {
    await updatePayment({
      id: payment.value?.id,
      paymentGatewayCode: method.code,
    });
  }

  watch(allItemsAreDigital, async (value, previousValue) => {
    // Update defaults if state changed not on initialization
    if (previousValue !== undefined && value !== undefined && previousValue !== value) {
      await setCheckoutDefaults();
    }
  });

  async function setCheckoutDefaults(): Promise<void> {
    if (allItemsAreDigital.value && shipment.value) {
      await removeShipment(shipment.value.id);
    }

    // Create at initialization to prevent duplication due to lack of id
    if (!allItemsAreDigital.value && !shipment.value) {
      await updateShipment({});
    }

    if (!payment.value) {
      await updatePayment({});
    }
  }

  async function initialize(): Promise<void> {
    initialized.value = false;
    placedOrder.value = null;
    loading.value = true;

    await setCheckoutDefaults();

    analytics("beginCheckout", { ...cart.value!, items: selectedLineItems.value });

    loading.value = false;
    initialized.value = true;
  }

  async function updateBillingOrDeliveryAddress(
    addressType: AddressType,
    inputAddress: InputAddressType,
  ): Promise<void> {
    if (
      addressType === AddressType.Billing &&
      (!payment.value?.billingAddress || !isEqualAddresses(payment.value?.billingAddress, inputAddress))
    ) {
      await updatePayment({
        id: payment.value?.id,
        billingAddress: inputAddress,
      });
    } else if (
      addressType === AddressType.Shipping &&
      (!shipment.value?.deliveryAddress || !isEqualAddresses(shipment.value?.deliveryAddress, inputAddress))
    ) {
      await updateShipment({
        id: shipment.value?.id,
        deliveryAddress: inputAddress,
      });
    }
  }

  function openAddOrUpdateAddressModal(
    addressType: AddressType,
    editableAddress?: MemberAddressType | CartAddressType,
  ): void {
    openModal({
      component: AddOrUpdateAddressModal,
      props: {
        address: editableAddress,

        async onResult(address: MemberAddressType) {
          closeModal();

          const inputAddress: InputAddressType = {
            ...omit(address, ["id", "isDefault", "description", "isFavorite"]),
            addressType,
          };

          await updateBillingOrDeliveryAddress(addressType, inputAddress);
        },
      },
    });
  }

  function openSelectAddressModal(addressType: AddressType): void {
    if (isCorporateMember.value) {
      organizationAddressesPage.value = 1;
    } else {
      personalAddressesPage.value = 1;
    }

    openModal({
      component: SelectAddressModal,

      props: {
        addresses,
        currentAddress:
          addressType === AddressType.Billing ? payment.value?.billingAddress : shipment.value?.deliveryAddress,
        isCorporateAddresses: isCorporateMember.value,
        paginationMode: "server",
        loading: isCorporateMember.value ? organizationAddressesLoading : personalAddressesLoading,
        totalCount: isCorporateMember.value ? organizationAddressesTotalCount : personalAddressesTotalCount,
        sort: isCorporateMember.value ? organizationAddressesSort : personalAddressesSort,
        filterContext: addressFilterContext,
        showFilters: true,
        sortableColumns: ["name"],
        onPageChange(newPage: number) {
          if (isCorporateMember.value) {
            organizationAddressesPage.value = newPage;
          } else {
            personalAddressesPage.value = newPage;
          }
        },
        onUpdateSort(newSort: ISortInfo) {
          if (isCorporateMember.value) {
            organizationAddressesPage.value = 1;
            organizationAddressesSort.value = newSort;
          } else {
            personalAddressesPage.value = 1;
            personalAddressesSort.value = newSort;
          }
        },
        onFilterChange() {
          const keyword = addressFilterContext.filterKeyword.value;
          const countryCodes = addressFilterContext.filterCountries.value?.termValues?.map((v) => v.value) ?? [];
          const regionIds = addressFilterContext.filterRegions.value?.termValues?.map((v) => v.value) ?? [];
          const cities = addressFilterContext.filterCities.value?.termValues?.map((v) => v.value) ?? [];
          if (isCorporateMember.value) {
            organizationAddressesPage.value = 1;
            organizationAddressesKeyword.value = keyword;
            organizationFilterCountryCodes.value = countryCodes;
            organizationFilterRegionIds.value = regionIds;
            organizationFilterCities.value = cities;
          } else {
            personalAddressesPage.value = 1;
            personalAddressesKeyword.value = keyword;
            personalFilterCountryCodes.value = countryCodes;
            personalFilterRegionIds.value = regionIds;
            personalFilterCities.value = cities;
          }
        },

        async onResult(address?: MemberAddressType) {
          if (!address) {
            return;
          }

          const inputAddress: InputAddressType = {
            ...omit(address, ["id", "isDefault", "description", "isFavorite"]),
            addressType,
          };

          await updateBillingOrDeliveryAddress(addressType, inputAddress);
        },

        onAddNewAddress() {
          setTimeout(() => {
            openAddOrUpdateAddressModal(addressType);
          }, 500);
        },
      },
    });
  }

  function onDeliveryAddressChange(): void {
    const totalCount = isCorporateMember.value
      ? organizationAddressesTotalCount.value
      : personalAddressesTotalCount.value;
    if (totalCount > 0) {
      openSelectAddressModal(AddressType.Shipping);
    } else {
      openAddOrUpdateAddressModal(AddressType.Shipping, shipment.value?.deliveryAddress);
    }
  }

  function onBillingAddressChange(): void {
    const totalCount = isCorporateMember.value
      ? organizationAddressesTotalCount.value
      : personalAddressesTotalCount.value;
    if (totalCount > 0) {
      openSelectAddressModal(AddressType.Billing);
    } else {
      openAddOrUpdateAddressModal(AddressType.Billing, payment.value?.billingAddress);
    }
  }

  function getNewAddresses(payload: {
    shippingAddress?: CartAddressType;
    billingAddress?: CartAddressType;
  }): MemberAddressType[] {
    const newAddresses: MemberAddressType[] = [];

    if (payload.shippingAddress) {
      newAddresses.push({
        ...payload.shippingAddress,
        isDefault: false,
        isFavorite: false,
        addressType: AddressType.BillingAndShipping,
      });
    }
    if (
      payload.billingAddress &&
      (!payload.shippingAddress || !isEqualAddresses(payload.shippingAddress, payload.billingAddress))
    ) {
      newAddresses.push({
        ...payload.billingAddress,
        isDefault: false,
        isFavorite: false,
        addressType: AddressType.BillingAndShipping,
      });
    }

    return newAddresses;
  }

  async function saveNewAddresses(payload: {
    shippingAddress?: CartAddressType;
    billingAddress?: CartAddressType;
  }): Promise<void> {
    const newAddresses: MemberAddressType[] = getNewAddresses(payload);

    if (isCorporateMember.value) {
      await addOrUpdateOrganizationAddresses(newAddresses);
    } else {
      await addOrUpdatePersonalAddresses(newAddresses);
    }
  }

  async function prepareOrderData(): Promise<void> {
    // Update payment with required properties
    const filledPayment: InputPaymentType = {
      id: payment.value!.id,
      amount: cart.value!.total.amount, // required
    };

    // Save shipping address as billing address
    if (!allItemsAreDigital.value && !isShippingMethodBopis.value && billingAddressEqualsShipping.value) {
      filledPayment.billingAddress = {
        ...omit(shipment.value!.deliveryAddress, ["id"]),
        addressType: AddressType.Billing,
      };
    }

    await updatePayment(filledPayment);

    // Reset purchase order number if it is unavailable
    if (!isPurchaseOrderNumberEnabled.value && purchaseOrderNumber.value) {
      await updatePurchaseOrderNumber("");
    }

    // Parallel saving of new addresses in account. Before cleaning shopping cart
    if (isAuthenticated.value) {
      void saveNewAddresses({
        shippingAddress:
          !allItemsAreDigital.value && !isShippingMethodBopis.value ? shipment.value!.deliveryAddress : undefined,
        billingAddress: payment.value!.billingAddress,
      });
    }
  }

  // Safety net for AC-6 (parity): the Place Order / Go to checkout buttons are already
  // disabled while any loyalty validation error is active, but if submission is somehow
  // reached we surface the SAME message the cart shows for that error code — never a
  // generic "Error when creating an order" toast.
  function notifyLoyaltyValidationErrors(): void {
    const messages = getLoyaltyValidationMessages(loyaltyValidationErrors.value, {
      translate: (key, params) => t(key, params),
      hasTranslation: (key) => te(key),
    });

    // Show every active loyalty error. Only the first toast replaces the previous attempt's loyalty
    // toasts (singleInGroup, scoped to the loyalty group so unrelated toasts survive); the rest are
    // appended. Using `single: true` per toast would clear the whole stack, leaving only the last.
    messages.forEach(({ text }, index) => {
      notifications.error({
        text,
        duration: 15000,
        group: "loyalty-validation",
        singleInGroup: index === 0,
      });
    });
  }

  async function completePlacedOrder(order: CustomerOrderType): Promise<void> {
    let orderPayed = false;
    let paymentRefused = false;
    // Read the saved card the buyer chose before the cart is refetched: the emptied cart closes the payment form, which clears the choice.
    const chosenSavedCardId = selectedSavedCardId.value;

    try {
      // Only run the registered cart payment processor when the selected method actually
      // supports cart payment. Otherwise a processor left over from a previously selected
      // cart-payment method (e.g. the shopper switched to a manual method, which unmounts
      // the card form without clearing the shared processor) could charge the card for an
      // order that should not be paid from the cart.
      const result = canPayFromCart.value ? await finalizePayment(order) : undefined;
      orderPayed = result?.isSuccess ?? false;
      // `null`: the form ran but got no payment, e.g. Accept.js rejected the card. `undefined`: no form paid here.
      paymentRefused = result !== undefined && !orderPayed;
    } catch (e) {
      Logger.error(`${useCheckout.name}.${createOrderFromCart.name}.paymentProcessor`, e);
      placedOrder.value = null;
      notifications.error({
        text: t("common.messages.payment_processing_error"),
        duration: 15000,
        single: true,
      });
      return;
    }

    await refetchCart();

    if (themeContext.value?.storeSettings?.defaultSelectedForCheckout && cart.value?.items.length) {
      selectCartItems(cart.value.items.map((item) => item.id));
    }

    clearState();

    analytics("placeOrder", order);
    void pushHistoricalEvent({
      eventType: "placeOrder",
      sessionId: order.id,
      productIds: order.items?.map((item) => item.productId),
      storeId: globals.storeId,
    });

    if (orderPayed) {
      analytics("purchase", order);
    }

    if (canPayNow.value && !orderPayed) {
      // Keep the saved card the buyer chose in the cart: the payment page would otherwise select the default card. A
      // refused payment is said there too, since the cart's payment form, which got the refusal, is gone.
      const query = {
        ...(chosenSavedCardId ? { card: chosenSavedCardId } : {}),
        ...(paymentRefused ? { refused: "1" } : {}),
      };
      await router.replace({
        name: "CheckoutPayment",
        query: Object.keys(query).length ? query : undefined,
      });
    } else {
      await router.replace({ name: "CheckoutCompleted" });
    }
  }

  async function createOrderFromCart(): Promise<CustomerOrderType | null> {
    // A module guard (e.g. subscription terms not accepted yet) holds the order back, also when called past the button.
    if (!canPlaceOrder.value) {
      Logger.warn(`${useCheckout.name}.${createOrderFromCart.name}: blocked by a checkout guard`);
      return null;
    }

    loading.value = true;

    await prepareOrderData();

    if (hasLoyaltyValidationErrors.value) {
      notifyLoyaltyValidationErrors();
      loading.value = false;
      return null;
    }

    try {
      // TODO remove as CustomerOrderType. Infer it from API
      placedOrder.value = (await _createOrderFromCart(cart.value!.id)) as CustomerOrderType;
    } catch (e) {
      Logger.error(`${useCheckout.name}.${createOrderFromCart.name}`, e);
    }

    if (placedOrder.value) {
      await completePlacedOrder(placedOrder.value);
    } else {
      notifications.error({
        text: t("common.messages.creating_order_error"),
        duration: 15000,
        single: true,
      });
    }

    loading.value = false;

    return placedOrder.value;
  }

  function clearState() {
    clearGlobalCheckoutState();
  }

  watch(() => route.params.cartId, clearState);

  return {
    deliveryAddress,
    shipmentMethod,
    billingAddress,
    paymentMethod,
    canPayFromCart,
    comment,
    billingAddressEqualsShipping,
    purchaseOrderNumber,
    isValidDeliveryAddress,
    isValidBillingAddress,
    isValidShipmentMethod,
    isValidPaymentMethod,
    isValidShipment,
    isValidPayment,
    isValidCheckout,
    isPurchaseOrderNumberEnabled,
    selectedPaymentMethodGroupType,
    canPayNow,
    initialize,
    onDeliveryAddressChange,
    onBillingAddressChange,
    setPaymentMethod,
    createOrderFromCart,
    loading: readonly(loading),
    changing: computed(() => commentChanging.value || purchaseOrderNumberChanging.value),
    placedOrder: computed(() => placedOrder.value),
    initialized: readonly(initialized),
    allOrderItemsAreDigital,
  };
}

/**
 * Whether the checkout is busy placing an order, read-only and without the rest of `useCheckout`. It stays `true` from
 * the order request until the shopper is sent to the payment or completion page (and while the checkout initializes).
 */
export function useOrderPlacement() {
  return { placingOrder: readonly(useGlobalCheckout().loading) };
}

const useCheckoutShared = createSharedComposableByArgs(_useCheckout, (args) => args?.[0] ?? "");

export function useCheckout() {
  const route = useRoute();
  const cartId = Array.isArray(route.params?.cartId) ? route.params?.cartId[0] : route.params?.cartId;

  return useCheckoutShared(cartId);
}
