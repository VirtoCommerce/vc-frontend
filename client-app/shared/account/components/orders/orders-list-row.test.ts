import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import OrderLinesPreview from "./order-lines-preview.vue";
import OrdersListRow from "./orders-list-row.vue";
import type { CustomerOrderType, OrderLineItemType } from "@/core/api/graphql/types";

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string, params?: Record<string, unknown>) => `${key}${JSON.stringify(params ?? {})}` }),
}));

vi.mock("@/core/composables", () => ({
  useBrowserTarget: () => ({ browserTarget: { value: "_self" } }),
}));

const TooltipStub = defineComponent({
  name: "VcTooltip",
  props: { disabled: { type: Boolean, default: false } },
  template: `<div><slot name="trigger" /><slot name="content" /></div>`,
});

const ButtonStub = defineComponent({
  name: "VcButton",
  emits: ["click"],
  template: `<button type="button" @click="$emit('click')"><slot /></button>`,
});

function lineItem(id: string, name: string, sku: string, quantity = 1): OrderLineItemType {
  return { id, name, sku, quantity, imageUrl: "", placedPrice: { amount: 1 } } as unknown as OrderLineItemType;
}

function createOrder(overrides: Partial<CustomerOrderType> = {}): CustomerOrderType {
  return {
    id: "order-1",
    number: "CO-1",
    createdDate: "2026-12-01T00:00:00Z",
    status: "New",
    customerName: "Jane Buyer",
    purchaseOrderNumber: "PO-77",
    currency: { code: "USD" },
    total: { amount: 3, formattedAmount: "$3.00", currency: { code: "USD" } },
    items: [lineItem("1", "Steel bolt", "SB-1", 2), lineItem("2", "Eyebolt M10", "EB-10", 5)],
    ...overrides,
  } as unknown as CustomerOrderType;
}

function mountRow(props: Partial<InstanceType<typeof OrdersListRow>["$props"]> = {}) {
  return mount(OrdersListRow, {
    props: { order: createOrder(), orderScope: "private", ...props },
    global: {
      stubs: {
        VcTooltip: TooltipStub,
        VcButton: ButtonStub,
        VcLink: { template: "<a><slot /></a>" },
        VcImage: true,
        VcBadge: true,
        VcPriceDisplay: true,
        OrderStatus: true,
      },
      mocks: {
        $t: (key: string, params?: unknown) => `${key}${JSON.stringify(params ?? {})}`,
        $d: (value: string) => value,
      },
    },
  });
}

describe("OrdersListRow", () => {
  it("shows the PO number under the order number, and the buyer only for all orders", () => {
    expect(mountRow().text()).not.toContain("Jane Buyer");
    expect(mountRow().text()).toContain('pages.account.orders.quick_list.purchase_order{"number":"PO-77"}');
    expect(mountRow({ orderScope: "organization" }).text()).toContain("Jane Buyer");
  });

  it('lists the matched lines as "contains" when the keyword matches a product', () => {
    const text = mountRow({ keyword: "eyebolt" }).text();

    expect(text).toContain("pages.account.orders.quick_list.contains");
    expect(text).toContain("Eyebolt M10");
    expect(text).not.toContain("pages.account.orders.quick_list.items_summary");
  });

  it("summarises all lines when the keyword matches no product", () => {
    const text = mountRow({ keyword: "CO-1" }).text();

    expect(text).not.toContain("pages.account.orders.quick_list.contains");
    expect(text).toContain("pages.account.orders.quick_list.items_summary");
  });

  it("puts the matched line first in the quick view", () => {
    const preview = mountRow({ keyword: "eyebolt" }).findComponent(OrderLinesPreview);

    expect(preview.props("items").map((item: OrderLineItemType) => item.id)).toEqual(["2", "1"]);
  });

  it("opens the lines with the toggle and turns the quick view off while they are open", async () => {
    const wrapper = mountRow();
    const toggle = wrapper.find('[data-test-id="order-CO-1-items-button"]');

    expect(wrapper.findAllComponents(OrderLinesPreview)).toHaveLength(1);
    expect(toggle.attributes("aria-expanded")).toBe("false");

    await toggle.trigger("click");

    expect(wrapper.findAllComponents(OrderLinesPreview)).toHaveLength(2);
    expect(toggle.attributes("aria-expanded")).toBe("true");
    expect(wrapper.findComponent(TooltipStub).props("disabled")).toBe(true);
  });

  it("turns the quick view off in the card layout", () => {
    expect(mountRow({ mobile: true }).findComponent(TooltipStub).props("disabled")).toBe(true);
  });

  it("has no toggle when the order has no lines", () => {
    expect(
      mountRow({ order: createOrder({ items: [] }) })
        .find('[data-test-id="order-CO-1-items-button"]')
        .exists(),
    ).toBe(false);
  });
});
