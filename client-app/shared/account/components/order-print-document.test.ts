import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { computed, defineComponent } from "vue";
import OrderPrintDocument from "./order-print-document.vue";
import type { CustomerOrderType } from "@/core/api/graphql/types";

const PrintDocumentStub = vi.hoisted(() => ({ name: "PrintDocumentStub", props: ["notes"], template: "<div />" }));

vi.mock("@/shared/common/components/print-document.vue", () => ({ default: PrintDocumentStub }));
vi.mock("@/shared/common/composables", () => ({
  usePrintDocumentGroups: () => ({ getGroups: () => [] }),
  usePrintDocumentTotals: () => ({ getTotals: () => [] }),
}));
vi.mock("../composables/useOrderView", () => ({
  useOrderView: () => ({
    giftItems: computed(() => []),
    orderItems: computed(() => []),
    allItemsAreDigital: computed(() => true),
    shipment: computed(() => undefined),
    deliveryAddress: computed(() => undefined),
    pickupLocation: computed(() => undefined),
    billingAddress: computed(() => undefined),
    shipmentMethodName: computed(() => ""),
    paymentMethodName: computed(() => undefined),
    shipToTitle: computed(() => ""),
  }),
}));
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key, d: () => "Dec 21, 2026" }) }));

function getNotes(order: Partial<CustomerOrderType>) {
  const { notes } = mount(OrderPrintDocument, {
    props: { order: { number: "CO-1", ...order } as CustomerOrderType },
    global: { mocks: { $t: (key: string) => key } },
  })
    .findComponent(defineComponent(PrintDocumentStub))
    .props() as { notes: unknown };

  return notes;
}

describe("OrderPrintDocument", () => {
  it("prints the cancellation reason before the comment", () => {
    expect(getNotes({ cancelReason: "Out of stock", comment: "Call first" })).toEqual([
      { label: "shared.print_document.order.cancel_reason", text: "Out of stock" },
      { label: "common.titles.order_comment", text: "Call first" },
    ]);
  });

  it("prints no notes for an order without them", () => {
    expect(getNotes({})).toEqual([]);
  });
});
