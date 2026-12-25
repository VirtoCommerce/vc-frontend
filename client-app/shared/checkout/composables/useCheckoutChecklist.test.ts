// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";
import { useCheckoutChecklist } from "./useCheckoutChecklist";

const PICKUP_CODE = "BuyOnlinePickupInStore";

function createState() {
  const state = {
    isAuthenticated: ref(true),
    cart: ref<{ validationErrors: { objectType: string; objectId: string }[] }>({ validationErrors: [] }),
    shipment: ref<{ shipmentMethodCode?: string }>({ shipmentMethodCode: "FixedRate" }),
    payment: ref<{ billingAddress?: object }>({ billingAddress: {} }),
    selectedLineItems: ref([{ id: "line-1" }, { id: "line-2" }]),
    availableShippingMethods: ref([{ code: "FixedRate" }, { code: PICKUP_CODE }]),
    hasValidationErrors: ref(false),
    hasLoyaltyValidationErrors: ref(false),
    initialized: ref(true),
    canPayFromCart: ref(false),
    isValidDeliveryAddress: ref(true),
    isValidShipmentMethod: ref(true),
    isValidBillingAddress: ref(true),
    isValidPaymentMethod: ref(true),
    isExternalCheckout: ref(false),
    isSinglePageCheckout: ref(true),
    isShippingSectionVisible: ref(true),
    isPaymentSectionVisible: ref(true),
    isCanFinalizePayment: ref(false),
  };

  return {
    ...state,
    hasOnlyUnselectedLineItems: computed(() => state.selectedLineItems.value.length === 0),
    isValidShipment: computed(() => state.isValidDeliveryAddress.value && state.isValidShipmentMethod.value),
  };
}

const mocks = vi.hoisted(() => ({ state: {} }));
let state: ReturnType<typeof createState>;

vi.mock("@/shared/account", () => ({ useUser: () => mocks.state }));
vi.mock("@/shared/cart", () => ({
  LOYALTY_VALIDATION_ALERT_ELEMENT_ID: "loyalty",
  PRODUCTS_SECTION_ELEMENT_ID: "products",
  getLineItemErrorsElementId: (id: string) => `errors-${id}`,
  useFullCart: () => mocks.state,
}));
vi.mock("@/shared/payment/composables", () => ({ usePayment: () => mocks.state }));
vi.mock("./useBopis", () => ({ BOPIS_CODE: "BuyOnlinePickupInStore" }));
vi.mock("./useCheckout", () => ({ useCheckout: () => mocks.state }));
vi.mock("./useCheckoutSections", () => ({ useCheckoutSections: () => mocks.state }));
vi.mock("./useExternalCheckout", () => ({ useExternalCheckout: () => mocks.state }));

function getNames(): string[] {
  return useCheckoutChecklist().items.value.map((item) => item.name);
}

function missEverything(): void {
  state.isValidDeliveryAddress.value = false;
  state.isValidShipmentMethod.value = false;
  state.isValidBillingAddress.value = false;
  state.isValidPaymentMethod.value = false;
}

describe("useCheckoutChecklist", () => {
  beforeEach(() => {
    state = createState();
    mocks.state = state;
  });

  it("is empty when nothing is missing", () => {
    expect(getNames()).toEqual([]);
  });

  it("lists the missing fields in page order", () => {
    missEverything();
    state.hasValidationErrors.value = true;

    expect(getNames()).toEqual(["itemIssues", "shippingAddress", "shippingMethod", "billingAddress", "paymentMethod"]);
  });

  it("drops an item once its field is filled in", () => {
    missEverything();
    const { items } = useCheckoutChecklist();

    state.isValidDeliveryAddress.value = true;

    expect(items.value.map((item) => item.name)).toEqual(["shippingMethod", "billingAddress", "paymentMethod"]);
  });

  it("asks only to select items when none is selected", () => {
    missEverything();
    state.selectedLineItems.value = [];

    expect(useCheckoutChecklist().items.value).toEqual([{ name: "noItems", targetId: "products" }]);
  });

  it("leads to the first selected line with an error", () => {
    state.hasValidationErrors.value = true;
    state.cart.value = { validationErrors: [{ objectType: "LineItem", objectId: "line-2" }] };

    expect(useCheckoutChecklist().items.value).toEqual([{ name: "itemIssues", targetId: "errors-line-2" }]);
  });

  it("leads to the products when the error is not on a line", () => {
    state.hasValidationErrors.value = true;
    state.cart.value = { validationErrors: [{ objectType: "CartProduct", objectId: "product-1" }] };

    expect(useCheckoutChecklist().items.value).toEqual([{ name: "itemIssues", targetId: "products" }]);
  });

  it("leads to the loyalty message after the missing fields", () => {
    state.isValidPaymentMethod.value = false;
    state.hasLoyaltyValidationErrors.value = true;

    expect(getNames()).toEqual(["paymentMethod", "loyaltyIssues"]);
    expect(useCheckoutChecklist().items.value.at(-1)?.targetId).toBe("loyalty");
  });

  it.each([
    ["is chosen", PICKUP_CODE, [{ code: "FixedRate" }, { code: PICKUP_CODE }]],
    ["is the only method", undefined, [{ code: PICKUP_CODE }]],
  ])("asks for a pickup point instead of an address and a method when pickup %s", (_, code, methods) => {
    state.shipment.value = { shipmentMethodCode: code };
    state.availableShippingMethods.value = methods;
    state.isValidDeliveryAddress.value = false;
    state.isValidShipmentMethod.value = !!code;

    expect(getNames()).toEqual(["pickupPoint"]);
  });

  it("asks for a billing address of its own when pickup is the only method", () => {
    state.shipment.value = {};
    state.availableShippingMethods.value = [{ code: PICKUP_CODE }];
    state.payment.value = {};

    expect(getNames()).toEqual(["billingAddress"]);
  });

  it("skips the fields of hidden sections", () => {
    missEverything();
    state.isShippingSectionVisible.value = false;

    expect(getNames()).toEqual(["billingAddress", "paymentMethod"]);

    state.isPaymentSectionVisible.value = false;

    expect(getNames()).toEqual([]);
  });

  it("asks for the card until its details are valid", () => {
    state.canPayFromCart.value = true;

    expect(getNames()).toEqual(["paymentCard"]);

    state.isCanFinalizePayment.value = true;

    expect(getNames()).toEqual([]);
  });

  it("does not ask a guest for the card, whose form is not on the page", () => {
    state.canPayFromCart.value = true;
    state.isAuthenticated.value = false;

    expect(getNames()).toEqual([]);
  });

  it.each([
    ["before the checkout is initialized", () => (state.initialized.value = false)],
    ["in a multistep checkout", () => (state.isSinglePageCheckout.value = false)],
    ["in an external checkout", () => (state.isExternalCheckout.value = true)],
  ])("is empty %s", (_, arrange) => {
    missEverything();
    arrange();

    expect(getNames()).toEqual([]);
  });
});
