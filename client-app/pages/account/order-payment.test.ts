import { enableAutoUnmount, flushPromises, shallowMount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getFullOrder } from "@/core/api/graphql";
import { useUserOrder } from "@/shared/account/composables/useUserOrder";
import OrderPaymentPage from "./order-payment.vue";
import type { CustomerOrderType } from "@/core/api/graphql/types";
import PaymentProcessingAuthorizeNet from "@/shared/payment/components/payment-processing-authorize-net.vue";

vi.mock("@/core/api/graphql", () => ({
  addOrUpdateOrderPayment: vi.fn(),
  getShortOrder: vi.fn(),
  getFullOrder: vi.fn(),
}));

vi.mock("@/shared/account/composables/useOrderView", () => ({ useOrderView: () => ({}) }));

vi.mock("@/shared/account", async () => ({
  useUserOrder: (await import("@/shared/account/composables/useUserOrder")).useUserOrder,
}));

vi.mock("@/core/composables", () => ({ usePageHead: vi.fn(), useBreadcrumbs: () => [] }));

vi.mock("@/core/composables/useModuleSettings", () => ({
  useModuleSettings: () => ({ getModuleSettings: () => ({}) }),
}));

vi.mock("@/shared/checkout", () => ({ OrderSummary: {}, SelectPaymentMethodModal: {} }));

vi.mock("@/shared/common", () => ({ ContactAdministratorLink: {} }));

vi.mock("@/shared/modal", () => ({ useModal: () => ({ openModal: vi.fn(), closeModal: vi.fn() }) }));

vi.mock("@/shared/payment", () => ({
  PaymentActionType: { Redirection: 2 },
  PaymentProcessingManual: {},
  PaymentProcessingRedirection: {},
  usePayment: () => ({ selectedSavedCardId: { value: undefined } }),
}));

vi.mock("@/shared/account/components/add-or-update-address-modal.vue", () => ({ default: {} }));

vi.mock("@/shared/payment/components/payment-processing-authorize-net.vue", () => ({
  default: { name: "PaymentProcessingAuthorizeNet", props: ["order"], template: "<div />" },
}));

vi.mock("@/shared/payment/components/payment-processing-cyber-source.vue", () => ({ default: {} }));

vi.mock("@/shared/payment/components/payment-processing-datatrans.vue", () => ({ default: {} }));

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));

vi.mock("vue-router", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

enableAutoUnmount(afterEach);

const slots = { template: "<div><slot /><slot name='default-container' /></div>" };

function createOrder(id: string) {
  return {
    id,
    number: id,
    inPayments: [{ id: `payment-${id}`, paymentMethod: { code: "AuthorizeNetPaymentMethod" } }],
    availablePaymentMethods: [{ code: "AuthorizeNetPaymentMethod" }],
  } as unknown as CustomerOrderType;
}

function mountPage(orderId: string) {
  return shallowMount(OrderPaymentPage, {
    props: { orderId },
    global: {
      mocks: { $t: (key: string) => key },
      stubs: { VcLayout: slots, VcWidget: slots, OrderPaymentMethod: slots },
    },
  });
}

describe("order payment page", () => {
  it("opens the payment form only for its own order, not for the one viewed before", async () => {
    vi.mocked(getFullOrder).mockResolvedValueOnce(createOrder("order-1"));
    await useUserOrder().fetchFullOrder({ id: "order-1" });
    let load!: (order: CustomerOrderType) => void;
    vi.mocked(getFullOrder)
      .mockClear()
      .mockReturnValueOnce(new Promise((resolve) => (load = resolve as never)));

    const wrapper = mountPage("order-2");
    await flushPromises();
    expect(wrapper.findComponent(PaymentProcessingAuthorizeNet).exists()).toBe(false);

    load(createOrder("order-2"));
    await flushPromises();
    expect(wrapper.findComponent(PaymentProcessingAuthorizeNet).props("order")).toMatchObject({ id: "order-2" });
    expect(getFullOrder).toHaveBeenCalledOnce();
  });

  it("opens a new payment form when the page moves to another order", async () => {
    vi.mocked(getFullOrder).mockImplementation(({ id }) => Promise.resolve(createOrder(id!) as never));
    const wrapper = mountPage("order-1");
    await flushPromises();
    const firstForm = wrapper.findComponent(PaymentProcessingAuthorizeNet).vm;

    await wrapper.setProps({ orderId: "order-2" });
    await flushPromises();

    const secondForm = wrapper.findComponent(PaymentProcessingAuthorizeNet);
    expect(secondForm.props("order")).toMatchObject({ id: "order-2" });
    expect(secondForm.vm).not.toBe(firstForm);
  });
});
