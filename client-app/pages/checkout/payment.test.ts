import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import Payment from "./payment.vue";

const h = vi.hoisted(() => ({
  replace: vi.fn(),
  selectedSavedCardId: { value: undefined as string | undefined },
}));

vi.mock("vue-router", () => ({ useRoute: () => ({ query: {} }), useRouter: () => ({ replace: h.replace }) }));

vi.mock("@/shared/checkout", async () => {
  const { ref } = await import("vue");
  return {
    OrderSummary: { template: "<div />" },
    useCheckout: () => ({
      placedOrder: ref({ number: "1", inPayments: [{ paymentMethod: { typeName: "AuthorizeNetPaymentMethod" } }] }),
      allOrderItemsAreDigital: ref(false),
    }),
  };
});

vi.mock("@/shared/payment", () => ({
  PaymentActionType: { Redirection: 1 },
  PaymentProcessingRedirection: {},
  usePayment: () => ({ selectedSavedCardId: h.selectedSavedCardId }),
}));

vi.mock("@/shared/payment/components/payment-processing-authorize-net.vue", () => ({
  default: { name: "AuthorizeNet", emits: ["success", "fail"], template: "<div />" },
}));
vi.mock("@/shared/payment/components/payment-processing-cyber-source.vue", () => ({ default: {} }));
vi.mock("@/shared/payment/components/payment-processing-datatrans.vue", () => ({ default: {} }));

function mountForm() {
  return mount(Payment, {
    global: {
      mocks: { $t: (key: string) => key },
      stubs: {
        VcLayout: { template: "<div><slot /><slot name='sidebar' /></div>" },
        VcWidget: { template: "<div><slot name='default-container' /></div>" },
        VcImage: true,
        VcAlert: true,
        ExtensionPointList: true,
      },
    },
  }).findComponent({ name: "AuthorizeNet" });
}

describe("checkout payment page", () => {
  afterEach(() => {
    vi.clearAllMocks();
    h.selectedSavedCardId.value = undefined;
  });

  it.each(["card-2", "new"])("hands the refused choice %s to the result page", (card) => {
    h.selectedSavedCardId.value = card;

    mountForm().vm.$emit("fail");

    expect(h.replace).toHaveBeenCalledWith({
      name: "CheckoutPaymentResult",
      params: { status: "failure" },
      query: { card },
    });
  });

  it("hands over no card after a successful payment", () => {
    h.selectedSavedCardId.value = "card-2";

    mountForm().vm.$emit("success");

    expect(h.replace).toHaveBeenCalledWith({
      name: "CheckoutPaymentResult",
      params: { status: "success" },
      query: undefined,
    });
  });
});
