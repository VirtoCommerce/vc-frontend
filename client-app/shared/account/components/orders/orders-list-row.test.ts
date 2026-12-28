import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import OrderLinesPreview from "./order-lines-preview.vue";
import OrderThumbnails from "./order-thumbnails.vue";
import OrdersListRow from "./orders-list-row.vue";
import type { CustomerOrderType, OrderLineItemType } from "@/core/api/graphql/types";

enableAutoUnmount(afterEach);

function translate(key: string, params?: unknown): string {
  return `${key}${JSON.stringify(params ?? {})}`;
}

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: translate, n: (value: number) => String(value) }),
}));

const { openModal } = vi.hoisted(() => ({ openModal: vi.fn() }));

vi.mock("@/shared/modal", () => ({
  useModal: () => ({ openModal }),
}));

vi.mock("@/core/composables", () => ({
  useBrowserTarget: () => ({ browserTarget: { value: "_self" } }),
}));

const goToOrderDetails = vi.hoisted(() => vi.fn());

vi.mock("../../composables/useOrderNavigation", () => ({
  useOrderNavigation: () => ({ goToOrderDetails }),
}));

// The real tooltip mounts its content only while it is open, so the stub never renders it.
const TooltipStub = defineComponent({
  name: "VcTooltip",
  props: { disabled: { type: Boolean, default: false } },
  template: `<div><slot name="trigger" /></div>`,
});

const OpenTooltipStub = defineComponent({
  name: "VcTooltip",
  props: { disabled: { type: Boolean, default: false } },
  template: `<div><slot name="trigger" /><slot name="content" /></div>`,
});

const ButtonStub = defineComponent({
  name: "VcButton",
  emits: ["click"],
  template: `<button type="button" @click="$emit('click', $event)"><slot /></button>`,
});

const TOGGLE = '[data-test-id="order-CO-1-items-button"]';

function lineItem(id: string, name: string, sku: string, quantity = 1, isGift = false): OrderLineItemType {
  return { id, name, sku, quantity, isGift, imageUrl: "", placedPrice: { amount: 1 } } as unknown as OrderLineItemType;
}

function createOrder(overrides: Partial<CustomerOrderType> = {}): CustomerOrderType {
  return {
    id: "order-1",
    number: "CO-1",
    createdDate: "2026-12-01T00:00:00Z",
    status: "New",
    customerName: "Jane Buyer",
    purchaseOrderNumber: "PO-77",
    inPayments: [{ number: "IN-5" }],
    currency: { code: "USD" },
    total: { amount: 3, formattedAmount: "$3.00", currency: { code: "USD" } },
    items: [lineItem("1", "Steel bolt", "SB-1", 2), lineItem("2", "Eyebolt M10", "EB-10", 5)],
    ...overrides,
  } as unknown as CustomerOrderType;
}

function mountRow(props: Partial<InstanceType<typeof OrdersListRow>["$props"]> = {}, tooltip = TooltipStub) {
  return mount(OrdersListRow, {
    props: { order: createOrder(), orderScope: "private", card: true, ...props },
    global: {
      stubs: {
        VcTooltip: tooltip,
        VcButton: ButtonStub,
        VcLink: { template: "<a><slot /></a>" },
        VcImage: true,
        VcBadge: { template: "<span><slot /></span>" },
        VcTable: true,
        VcTableColumn: true,
        VcPriceDisplay: true,
        OrderStatus: true,
      },
      mocks: { $t: translate, $d: (value: string) => value, $n: (value: number) => String(value) },
    },
  });
}

async function expand(wrapper: ReturnType<typeof mountRow>) {
  await wrapper.find(TOGGLE).trigger("click");

  return wrapper.findComponent(OrderLinesPreview);
}

const PO = 'pages.account.orders.quick_list.purchase_order{"number":"PO-77"}';
const INVOICE = 'pages.account.orders.quick_list.invoice{"number":"IN-5"}';

describe("OrdersListRow", () => {
  beforeEach(() => {
    goToOrderDetails.mockClear();
  });

  it("shows the PO number in my orders and the buyer instead of it in all orders, with the invoice in both", () => {
    const myOrders = mountRow().text();
    const allOrders = mountRow({ orderScope: "organization" }).text();

    expect(myOrders).not.toContain("Jane Buyer");
    expect(myOrders).toContain(PO);
    expect(myOrders).toContain(INVOICE);
    expect(allOrders).toContain("Jane Buyer");
    expect(allOrders).not.toContain(PO);
    expect(allOrders).toContain(INVOICE);
  });

  it("opens the order on a click anywhere in the row", async () => {
    const wrapper = mountRow({ card: false });

    await wrapper.find("td").trigger("click");

    expect(goToOrderDetails).toHaveBeenCalledWith(expect.objectContaining({ id: "order-1" }));
  });

  it("leaves a button to itself when its handler replaces the clicked icon", () => {
    const wrapper = mountRow({ card: false });
    const button = wrapper.find('[data-test-id="order-CO-1-items-icon-button"]').element;
    const icon = document.createElement("span");

    button.append(icon);
    button.addEventListener("click", () => icon.remove());
    icon.dispatchEvent(new MouseEvent("click", { bubbles: true }));

    expect(goToOrderDetails).not.toHaveBeenCalled();
  });

  it("leaves clicks inside the opened lines of a card to the lines", async () => {
    const wrapper = mountRow();

    await wrapper.find(TOGGLE).trigger("click");
    await wrapper.findComponent(OrderLinesPreview).trigger("click");

    expect(goToOrderDetails).not.toHaveBeenCalled();
  });

  it("leaves the row's own links and buttons to themselves", async () => {
    const wrapper = mountRow();

    await wrapper.find("a").trigger("click");
    await wrapper.find(TOGGLE).trigger("click");

    expect(goToOrderDetails).not.toHaveBeenCalled();
  });

  it('lists the matched lines as "contains" when the keyword matches a product', () => {
    const text = mountRow({ keyword: "eyebolt", order: createOrder({ matchedLineItemIds: ["2"] }) }).text();

    expect(text).toContain("pages.account.orders.quick_list.contains");
    expect(text).toContain("Eyebolt M10");
    expect(text).not.toContain("pages.account.orders.quick_list.items_summary");
  });

  it("summarises all lines when the keyword matches no product", () => {
    const text = mountRow({ keyword: "CO-1" }).text();

    expect(text).not.toContain("pages.account.orders.quick_list.contains");
    expect(text).toContain("pages.account.orders.quick_list.items_summary");
  });

  it("names the SKU of a line the keyword found by it", () => {
    const text = mountRow({ keyword: "eb-1", order: createOrder({ matchedLineItemIds: ["2"] }) }).text();

    expect(text).toContain("EB-10");
    expect(text).toContain("Eyebolt M10");
  });

  it("leaves the SKU out when the name shows the whole keyword", () => {
    const items = [lineItem("1", "Eyebolt EB-10", "EB-10")];
    const text = mountRow({ keyword: "eb-10", order: createOrder({ items, matchedLineItemIds: ["1"] }) }).text();

    expect(text.match(/EB-10/g)).toHaveLength(1);
  });

  it("keeps the matched word in sight in a long name", () => {
    const items = [lineItem("1", "Heavy duty stainless steel marine eyebolt M10", "SB-1")];
    const text = mountRow({ keyword: "eyebolt", order: createOrder({ items, matchedLineItemIds: ["1"] }) }).text();

    expect(text).toContain("…steel marine eyebolt M10");
  });

  it("names a gift the keyword found, marked as a gift, and still leaves it out of the counts and the lines", async () => {
    const wrapper = mountRow({
      keyword: "sample",
      order: createOrder({
        items: [lineItem("1", "Steel bolt", "SB-1", 2), lineItem("gift", "Free sample", "GIFT-1", 1, true)],
        matchedLineItemIds: ["gift"],
      }),
    });

    expect(wrapper.text()).toContain("pages.account.orders.quick_list.contains");
    expect(wrapper.text()).toContain("shared.checkout.accepted_gifts.gift_label");
    expect(wrapper.text()).toContain("Free sample");
    expect(wrapper.text()).toContain('pages.account.orders.quick_list.units{"n":"2"}');
    expect((await expand(wrapper)).props("items").map((item: OrderLineItemType) => item.id)).toEqual(["1"]);
  });

  it("puts the matched line first in the opened lines", async () => {
    const preview = await expand(mountRow({ keyword: "eyebolt", order: createOrder({ matchedLineItemIds: ["2"] }) }));

    expect(preview.props("items").map((item: OrderLineItemType) => item.id)).toEqual(["2", "1"]);
  });

  it("leaves gift lines out of the counts, the photos and the lines", async () => {
    const order = createOrder({
      items: [lineItem("1", "Steel bolt", "SB-1", 2), lineItem("gift", "Free sample", "GIFT", 1, true)],
    });
    const wrapper = mountRow({ order });

    expect(wrapper.text()).toContain('pages.account.orders.quick_list.items{"n":"1"}');
    expect(wrapper.text()).toContain('pages.account.orders.quick_list.units{"n":"2"}');
    expect(wrapper.findComponent(OrderThumbnails).props("items")).toHaveLength(1);
    expect((await expand(wrapper)).props("items").map((item: OrderLineItemType) => item.id)).toEqual(["1"]);
  });

  it("opens the lines with the toggle and turns the quick view off while they are open", async () => {
    const wrapper = mountRow();
    const toggle = wrapper.find(TOGGLE);

    expect(wrapper.findComponent(OrderLinesPreview).exists()).toBe(false);
    expect(toggle.attributes("aria-expanded")).toBe("false");
    expect(toggle.attributes("aria-controls")).toBeUndefined();

    await toggle.trigger("click");

    expect(wrapper.findComponent(OrderLinesPreview).exists()).toBe(true);
    expect(toggle.attributes("aria-expanded")).toBe("true");
    expect(toggle.attributes("aria-controls")).toBeTruthy();
    expect(wrapper.findComponent(TooltipStub).props("disabled")).toBe(true);
  });

  it("names the square row button by its item count and opens the lines in a row of their own", async () => {
    const wrapper = mountRow({ card: false });
    const iconButton = wrapper.find('[data-test-id="order-CO-1-items-icon-button"]');

    expect(iconButton.attributes("aria-label")).toBe('pages.account.orders.quick_list.items{"n":"2"}');

    await iconButton.trigger("click");

    expect(wrapper.findComponent(OrderLinesPreview).exists()).toBe(true);
    expect(wrapper.find("td[colspan]").attributes("colspan")).toBe("4");
    expect(iconButton.attributes("aria-expanded")).toBe("true");
  });

  it.each([true, false])("passes the keyword to the opened lines (card: %s)", async (card) => {
    const wrapper = mountRow({ card, keyword: "bolt" });

    await wrapper.find(card ? TOGGLE : '[data-test-id="order-CO-1-items-icon-button"]').trigger("click");

    expect(wrapper.findComponent(OrderLinesPreview).props("keyword")).toBe("bolt");
  });

  it("turns the quick view off on phones", () => {
    expect(mountRow({ mobile: true }).findComponent(TooltipStub).props("disabled")).toBe(true);
    expect(mountRow().findComponent(TooltipStub).props("disabled")).toBe(false);
  });

  it("has no toggle when the order has only gifts or no lines", () => {
    expect(
      mountRow({ order: createOrder({ items: [] }) })
        .find(TOGGLE)
        .exists(),
    ).toBe(false);
    expect(
      mountRow({ order: createOrder({ items: [lineItem("gift", "Free sample", "GIFT", 1, true)] }) })
        .find(TOGGLE)
        .exists(),
    ).toBe(false);
  });

  it("caps the quick view at four lines and counts the rest and their units", () => {
    const items = Array.from({ length: 10 }, (_, i) => lineItem(String(i), `Item ${i}`, `SKU-${i}`, i));
    const wrapper = mountRow({ order: createOrder({ items }) }, OpenTooltipStub);

    expect(wrapper.findComponent(OrderLinesPreview).props("items")).toHaveLength(4);
    expect(wrapper.text()).toContain(
      translate("pages.account.orders.quick_list.more_items_and_units", {
        items: translate("pages.account.orders.quick_list.more_items", { n: "6" }),
        units: translate("pages.account.orders.quick_list.units", { n: "39" }),
      }),
    );
  });

  it("shows every line in the quick view of a small order", () => {
    const wrapper = mountRow({}, OpenTooltipStub);

    expect(wrapper.findComponent(OrderLinesPreview).props("items")).toHaveLength(2);
    expect(wrapper.text()).not.toContain("more_items");
  });

  it("opens the reorder popup for the order from the row and from the card", async () => {
    for (const card of [false, true]) {
      openModal.mockClear();

      await mountRow({ card }).find('[data-test-id="order-CO-1-reorder-button"]').trigger("click");

      expect(openModal).toHaveBeenCalledWith(
        expect.objectContaining({ props: { order: expect.objectContaining({ number: "CO-1" }) } }),
      );
    }
  });
});
