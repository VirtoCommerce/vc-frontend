import { enableAutoUnmount, flushPromises, shallowMount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, nextTick } from "vue";
import { createI18n } from "vue-i18n";
import { OrderStatusCode } from "@/core/constants/order-status";
import { setGlobals } from "@/core/globals";
import { BOPIS_CODE } from "@/shared/checkout/composables/useBopis";
import OrderDetails from "./order-details.vue";
import type { I18n } from "@/i18n";
import OrderMethodInfo from "@/shared/account/components/order-method-info.vue";

const getFullOrder = vi.hoisted(() => vi.fn());

vi.mock("@/core/api/graphql", () => ({ getFullOrder, getShortOrder: vi.fn(), addOrUpdateOrderPayment: vi.fn() }));
vi.mock("@/core/composables", () => ({ useBreadcrumbs: vi.fn(), usePageHead: vi.fn() }));
vi.mock("@/shared/account", async () => ({
  useUserOrder: (await import("@/shared/account/composables/useUserOrder")).useUserOrder,
  OrderLineItems: { name: "OrderLineItems", template: "<div />" },
  OrderPrintDocument: { name: "OrderPrintDocument", template: "<div />" },
}));
vi.mock("@/shared/cart", () => ({ useShortCart: () => ({}), getItemsForAddBulkItemsToCartResultsModal: vi.fn() }));
vi.mock("@/shared/cart/components/add-bulk-items-to-cart-results-modal.vue", () => ({ default: {} }));
vi.mock("@/shared/checkout", () => ({
  AcceptedGifts: { name: "AcceptedGifts", template: "<div />" },
  OrderCommentSection: { name: "OrderCommentSection", template: "<div />" },
  OrderSummary: { name: "OrderSummary", template: "<div />" },
}));
vi.mock("@/shared/checkout/composables/useBopis", () => ({ BOPIS_CODE: "BuyOnlinePickupInStore" }));
vi.mock("@/shared/common", () => ({
  AddressInfo: { name: "AddressInfo", template: "<div />" },
  VendorHeading: { name: "VendorHeading", template: "<div />" },
}));
vi.mock("@/shared/common/components/address-info-modal.vue", () => ({ default: {} }));
vi.mock("@/shared/layout", () => ({ BackButtonInHeader: { name: "BackButtonInHeader", template: "<div />" } }));
vi.mock("@/shared/modal", () => ({ useModal: () => ({ openModal: vi.fn(), closeModal: vi.fn() }) }));

const PAY = "common.buttons.pay_now";
const REORDER = "common.buttons.reorder_all";
const POINT_INFO = "pages.account.order_details.bopis.point_info";

const VcWidget = defineComponent({
  name: "VcWidget",
  props: { title: { type: String, default: undefined } },
  template: "<section><slot /></section>",
});
const VcButton = defineComponent({ name: "VcButton", template: "<button><slot /></button>" });

function messages(shipping: string, pickup: string, ground: string) {
  return {
    common: {
      titles: { shipping_address: shipping },
      methods: { delivery_by_id: { FixedRate_Ground: ground } },
    },
    pages: { account: { order_details: { bopis: { pickup_address: pickup } } } },
  };
}

// Any other key renders as itself.
const i18n = createI18n({
  legacy: false,
  locale: "en",
  missingWarn: false,
  messages: {
    en: messages("Shipping address", "Pickup address", "Ground"),
    de: messages("Lieferadresse", "Abholadresse", "Standard"),
  },
});

async function openPage(status: string, shipmentMethodCode = "FixedRate") {
  getFullOrder.mockResolvedValue({
    status,
    items: [{ id: "item-1", productType: "Physical" }],
    shipments: [
      { shipmentMethodCode, shipmentMethodOption: "Ground", deliveryAddress: { city: "Berlin" }, pickupLocation: {} },
    ],
    inPayments: [{ paymentMethod: { name: "Invoice" } }],
  });

  const wrapper = shallowMount(OrderDetails, {
    props: { orderId: "order-1" },
    global: {
      plugins: [i18n],
      mocks: { $cfg: {}, $canRenderExtensionPoint: () => false, $router: { push: vi.fn() } },
      stubs: {
        VcWidget,
        VcButton,
        VcLayout: { template: "<div><slot /><slot name='sidebar' /></div>" },
        OrderSummary: { template: "<div><slot name='footer' /></div>" },
        AddressInfo: { template: "<div><slot name='actions' /></div>" },
      },
    },
  });
  await flushPromises();

  return {
    buttons: () => wrapper.findAllComponents(VcButton).map((button) => button.text()),
    titles: () => wrapper.findAllComponents(VcWidget).map((widget) => widget.props("title")),
    methods: () => wrapper.findAllComponents(OrderMethodInfo).map((method) => method.props("name")),
  };
}

enableAutoUnmount(afterEach);

beforeEach(() => {
  i18n.global.locale.value = "en";
  setGlobals({ i18n: i18n as unknown as I18n });
});

describe("order details page", () => {
  it.each([
    [OrderStatusCode.NEW, true, false],
    [OrderStatusCode.PAYMENT_REQUIRED, true, false],
    [OrderStatusCode.COMPLETED, false, true],
    [OrderStatusCode.PROCESSING, false, false],
  ])("for a %s order offers payment: %s, reorder: %s", async (status, pay, reorder) => {
    const { buttons } = await openPage(status);

    expect(buttons().includes(PAY)).toBe(pay);
    expect(buttons().includes(REORDER)).toBe(reorder);
  });

  it("titles the address as shipping for a delivery and offers no pickup point info", async () => {
    const { titles, buttons } = await openPage(OrderStatusCode.NEW);

    expect(titles()).toContain("Shipping address");
    expect(titles()).not.toContain("Pickup address");
    expect(buttons()).not.toContain(POINT_INFO);
  });

  it("titles the address as pickup for a pick-up and offers the pickup point info", async () => {
    const { titles, buttons } = await openPage(OrderStatusCode.NEW, BOPIS_CODE);

    expect(titles()).toContain("Pickup address");
    expect(titles()).not.toContain("Shipping address");
    expect(buttons()).toContain(POINT_INFO);
  });

  it("names the shipping and payment methods and follows a language change", async () => {
    const { titles, methods } = await openPage(OrderStatusCode.NEW);
    expect(methods()).toEqual(["Ground", "Invoice"]);

    i18n.global.locale.value = "de";
    await nextTick();

    expect(methods()).toEqual(["Standard", "Invoice"]);
    expect(titles()).toContain("Lieferadresse");
  });
});
