import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { computed, defineComponent, ref } from "vue";
import CartPrintDocument from "./cart-print-document.vue";
import type { MoneyType } from "@/core/api/graphql/types";
import type { PrintDocumentItemGroupType, PrintDocumentTotalType } from "@/shared/common/types";

interface IState {
  cart?: Record<string, unknown>;
  allItemsAreDigital?: boolean;
  shipment?: { shipmentMethodCode?: string };
  deliveryAddress?: { line1: string };
}

const state = vi.hoisted((): IState => ({}));

const PrintDocumentStub = vi.hoisted(() => ({
  name: "PrintDocumentStub",
  props: ["totals", "groups"],
  template: "<div />",
}));

vi.mock("@/shared/common/components/print-document.vue", () => ({ default: PrintDocumentStub }));
vi.mock("../composables", () => ({
  useFullCart: () => ({
    cart: computed(() => state.cart),
    selectedLineItems: computed(() => []),
    allItemsAreDigital: computed(() => state.allItemsAreDigital),
    shipment: computed(() => state.shipment),
  }),
}));
vi.mock("@/shared/checkout/composables/useCheckout", () => ({
  useCheckout: () => ({
    deliveryAddress: computed(() => state.deliveryAddress),
    billingAddress: ref(undefined),
    shipmentMethod: ref(undefined),
    paymentMethod: ref(undefined),
  }),
}));
vi.mock("@/shared/common/composables", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/common/composables")>()),
  usePrintDate: () => ref(new Date(2026, 11, 21)),
  usePrintDocumentGroups: () => ({ getGroups: () => [] }),
}));
vi.mock("vue-i18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    d: () => "Dec 21, 2026",
    n: (value: number) => String(value),
  }),
}));

function money(amount: number): MoneyType {
  return { amount, formattedAmount: `$${amount}`, currency: { code: "USD" } } as MoneyType;
}

function mountDocument() {
  return mount(CartPrintDocument, {
    global: { mocks: { $t: (key: string) => key } },
  });
}

function getTotal(id: string): PrintDocumentTotalType | undefined {
  const { totals } = mountDocument().findComponent(defineComponent(PrintDocumentStub)).props() as {
    totals: PrintDocumentTotalType[];
  };

  return totals.find((total) => total.id === id);
}

const PENDING_TEXT = "shared.print_document.calculated_at_checkout";

describe("CartPrintDocument", () => {
  beforeEach(() => {
    state.cart = {
      currency: { code: "USD" },
      cartTotals: [],
      subTotal: money(100),
      total: money(100),
      shippingPrice: money(0),
      taxTotal: money(0),
    };
    state.allItemsAreDigital = false;
    state.shipment = undefined;
    state.deliveryAddress = undefined;
  });

  it("prints shipping as not known yet until a method is chosen", () => {
    expect(getTotal("shipping")).toMatchObject({ text: PENDING_TEXT });
  });

  it("prints a free shipping method as its amount", () => {
    state.shipment = { shipmentMethodCode: "FixedRate" };

    expect(getTotal("shipping")).toMatchObject({ value: money(0) });
  });

  it("leaves out shipping when every item is digital", () => {
    state.allItemsAreDigital = true;

    expect(getTotal("shipping")).toBeUndefined();
  });

  it("prints a zero tax as not known yet without an address", () => {
    expect(getTotal("tax")).toMatchObject({ text: PENDING_TEXT });
  });

  it("prints a zero tax as its amount once there is an address", () => {
    state.deliveryAddress = { line1: "1 Test Street" };

    expect(getTotal("tax")).toMatchObject({ value: money(0) });
  });

  it("prints the accepted gifts as their own group", () => {
    state.cart = { ...state.cart, gifts: [{ id: "gift-1", name: "Mug", quantity: 2, promotionId: "p" }] };

    const { groups } = mountDocument().findComponent(defineComponent(PrintDocumentStub)).props() as {
      groups: PrintDocumentItemGroupType[];
    };

    expect(groups.at(-1)).toMatchObject({ id: "gifts", items: [{ id: "gift-1", name: "Mug", quantity: 2 }] });
  });

  it("prints a tax the store already computed as its amount", () => {
    state.cart = { ...state.cart, taxTotal: money(2.2) };

    expect(getTotal("tax")).toMatchObject({ value: money(2.2) });
  });
});
