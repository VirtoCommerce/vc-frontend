import { enableAutoUnmount, mount, RouterLinkStub } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createI18n } from "vue-i18n";
import { VcItemCard } from "@/ui-kit/components/molecules";
import OrderCard from "./order-card.vue";
import OrderStatus from "./order-status.vue";
import type { OrderScopeType } from "../types";
import type { CustomerOrderType } from "@/core/api/graphql/types";

const mocks = vi.hoisted(() => ({ browserTarget: { value: "_self" } }));

vi.mock("@/core/composables", () => ({ useBrowserTarget: () => ({ browserTarget: mocks.browserTarget }) }));

const i18n = createI18n({ legacy: false, locale: "en", messages: { en: {} }, missingWarn: false, fallbackWarn: false });

enableAutoUnmount(afterEach);

beforeEach(() => {
  mocks.browserTarget.value = "_self";
});

function mountCard(orderScope: OrderScopeType = "private", overrides: Partial<CustomerOrderType> = {}) {
  const item = {
    id: "order-1",
    number: "CO-1",
    createdDate: "2026-12-01T00:00:00Z",
    status: "New",
    statusDisplayValue: "Brand new",
    customerName: "Jane Buyer",
    purchaseOrderNumber: "PO-77",
    inPayments: [{ number: "IN-5", paymentMethod: { name: "Bank card" } }],
    currency: { code: "USD" },
    total: { amount: 3, formattedAmount: "$3.00", currency: { code: "USD" } },
    ...overrides,
  } as unknown as CustomerOrderType;

  return mount(OrderCard, {
    props: { item, orderScope },
    global: {
      plugins: [i18n],
      components: { VcItemCard },
      stubs: { VcIcon: true, RouterLink: RouterLinkStub, OrderStatus: true, ExtensionPoint: true },
      mocks: { $canRenderExtensionPoint: () => false },
    },
  });
}

const metaTexts = (wrapper: ReturnType<typeof mountCard>) =>
  wrapper
    .findComponent(VcItemCard)
    .props("meta")!
    .map((item) => item.text);

describe("OrderCard", () => {
  it("links the number to the order and shows its total and whole status", () => {
    const wrapper = mountCard();
    const link = wrapper.findComponent(RouterLinkStub);

    expect(link.text()).toBe("CO-1");
    expect(link.props("to")).toEqual({ name: "OrderDetails", params: { orderId: "order-1" } });
    expect(wrapper.text()).toContain("$3.00");
    expect(wrapper.findComponent(OrderStatus).props()).toMatchObject({
      displayValue: "Brand new",
      wrap: true,
    });
  });

  it("names the PO in my orders and the buyer in all orders, with the payment type in both", () => {
    expect(metaTexts(mountCard("private"))).toEqual(["PO-77", "Bank card"]);
    expect(metaTexts(mountCard("organization"))).toEqual(["Jane Buyer", "Bank card"]);
  });

  it("opens the order where the store settings say", () => {
    expect(mountCard().findComponent(VcItemCard).props("target")).toBeUndefined();

    mocks.browserTarget.value = "_blank";

    expect(mountCard().findComponent(VcItemCard).props("target")).toBe("_blank");
  });
});
