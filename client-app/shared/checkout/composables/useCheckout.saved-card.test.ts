import { beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope } from "vue";
import { createOrderFromCart as createOrderFromCartApi } from "@/core/api/graphql";
import { _useCheckout } from "./useCheckout";

const h = vi.hoisted(() => ({
  replace: vi.fn(),
  refetch: vi.fn(),
  finalizePayment: vi.fn(),
  selectedSavedCardId: { value: undefined as string | undefined },
}));

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key, te: () => false }) }));

vi.mock("vue-router", () => ({
  useRoute: () => ({ params: {} }),
  useRouter: () => ({ replace: h.replace }),
}));

vi.mock("@/core/api/graphql", () => ({ createOrderFromCart: vi.fn() }));

vi.mock("@/core/composables", async () => {
  const { ref: vueRef } = await import("vue");
  return {
    useAnalytics: () => ({ analytics: vi.fn() }),
    useHistoricalEvents: () => ({ pushHistoricalEvent: vi.fn() }),
    useThemeContext: () => ({ themeContext: vueRef({ settings: {}, storeSettings: {} }) }),
  };
});

vi.mock("@/core/utilities", () => ({
  Logger: { error: vi.fn(), warn: vi.fn() },
  isEqualAddresses: () => false,
}));

vi.mock("@/shared/account", async () => {
  const { ref: vueRef } = await import("vue");
  const addresses = () => ({
    addresses: vueRef([]),
    loading: vueRef(false),
    totalCount: vueRef(0),
    page: vueRef(1),
    keyword: vueRef(""),
    filterCountryCodes: vueRef([]),
    filterRegionIds: vueRef([]),
    filterCities: vueRef([]),
    termFacets: vueRef([]),
    sort: vueRef(),
    addOrUpdateAddresses: vi.fn(),
  });
  return {
    useUser: () => ({ user: vueRef({}), isAuthenticated: vueRef(true), isCorporateMember: vueRef(false) }),
    useCustomerAddresses: addresses,
  };
});

vi.mock("@/shared/company", async () => {
  const { ref: vueRef } = await import("vue");
  return {
    useCurrentOrganizationAddresses: () => ({
      addresses: vueRef([]),
      loading: vueRef(false),
      totalCount: vueRef(0),
      page: vueRef(1),
      keyword: vueRef(""),
      filterCountryCodes: vueRef([]),
      filterRegionIds: vueRef([]),
      filterCities: vueRef([]),
      termFacets: vueRef([]),
      sort: vueRef(),
      addOrUpdateAddresses: vi.fn(),
    }),
  };
});

vi.mock("@/shared/cart", async () => {
  const { ref: vueRef } = await import("vue");
  return {
    EXTENDED_DEBOUNCE_IN_MS: 0,
    getLoyaltyValidationMessages: () => [],
    useFullCart: () => ({
      refetch: h.refetch,
      cart: vueRef({ id: "cart-1", total: { amount: 10 }, items: [] }),
      selectedLineItems: vueRef([]),
      selectCartItems: vi.fn(),
      shipment: vueRef({ id: "shipment-1", deliveryAddress: {} }),
      payment: vueRef({ id: "payment-1", paymentGatewayCode: "AuthorizeNetPaymentMethod" }),
      availableShippingMethods: vueRef([]),
      availablePaymentMethods: vueRef([
        { code: "AuthorizeNetPaymentMethod", paymentMethodGroupType: "BankCard", allowCartPayment: true },
      ]),
      hasValidationErrors: vueRef(false),
      loyaltyValidationErrors: vueRef([]),
      hasLoyaltyValidationErrors: vueRef(false),
      allItemsAreDigital: vueRef(true),
      updateShipment: vi.fn(),
      removeShipment: vi.fn(),
      updatePayment: vi.fn(),
      changeComment: vi.fn(),
      updatePurchaseOrderNumber: vi.fn(),
    }),
  };
});

vi.mock("@/shared/modal", () => ({ useModal: () => ({ openModal: vi.fn(), closeModal: vi.fn() }) }));

vi.mock("@/shared/notification", () => ({ useNotifications: () => ({ error: vi.fn() }) }));

vi.mock("@/shared/payment", () => ({
  PaymentMethodGroupType: { 0: "Manual", Manual: 0 },
  usePayment: () => ({ finalizePayment: h.finalizePayment, selectedSavedCardId: h.selectedSavedCardId }),
}));

vi.mock("@/shared/account/components/add-or-update-address-modal.vue", () => ({ default: {} }));
vi.mock("@/shared/checkout/components/select-address-modal.vue", () => ({ default: {} }));

describe("useCheckout: the saved card the buyer chose after a refused payment", () => {
  const scope = effectScope(true);
  const checkout = scope.run(() => _useCheckout())!;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createOrderFromCartApi).mockResolvedValue({
      id: "order-1",
      items: [],
      inPayments: [{ paymentMethod: { code: "AuthorizeNetPaymentMethod" } }],
    } as never);
    h.finalizePayment.mockResolvedValue({ isSuccess: false });
  });

  it("opens the payment page with that card, though refetching the cart closes the form and clears the choice", async () => {
    h.selectedSavedCardId.value = "card-mastercard";
    h.refetch.mockImplementation(() => {
      h.selectedSavedCardId.value = undefined;
    });

    await checkout.createOrderFromCart();

    expect(h.replace).toHaveBeenCalledWith({
      name: "CheckoutPayment",
      query: { card: "card-mastercard", refused: "1" },
    });
  });

  it("opens the payment page without a card when the buyer chose none", async () => {
    h.selectedSavedCardId.value = undefined;

    await checkout.createOrderFromCart();

    expect(h.replace).toHaveBeenCalledWith({ name: "CheckoutPayment", query: { refused: "1" } });
  });

  it("says the payment failed when the form got no payment at all, e.g. the card was rejected before it was sent", async () => {
    h.selectedSavedCardId.value = "new";
    h.finalizePayment.mockResolvedValue(null);

    await checkout.createOrderFromCart();

    expect(h.replace).toHaveBeenCalledWith({ name: "CheckoutPayment", query: { card: "new", refused: "1" } });
  });

  it("says nothing was refused when the order is paid on the payment page", async () => {
    h.selectedSavedCardId.value = undefined;
    h.finalizePayment.mockResolvedValue(undefined);

    await checkout.createOrderFromCart();

    expect(h.replace).toHaveBeenCalledWith({ name: "CheckoutPayment", query: undefined });
  });
});
