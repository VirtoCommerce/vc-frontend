import { enableAutoUnmount, mount, RouterLinkStub } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createI18n } from "vue-i18n";
import { VcBadge } from "@/ui-kit/components/atoms";
import { VcButton, VcItemCard } from "@/ui-kit/components/molecules";
import OrderStatus from "../order-status.vue";
import OrderLinesPreview from "./order-lines-preview.vue";
import OrderThumbnails from "./order-thumbnails.vue";
import OrdersListCard from "./orders-list-card.vue";
import type { CustomerOrderType, OrderLineItemType } from "@/core/api/graphql/types";

const { openModal, browserTarget } = vi.hoisted(() => ({ openModal: vi.fn(), browserTarget: { value: "_self" } }));

vi.mock("@/shared/modal", () => ({ useModal: () => ({ openModal }) }));
vi.mock("@/core/composables", () => ({ useBrowserTarget: () => ({ browserTarget }) }));

const messages = {
  en: {
    pages: {
      account: {
        orders: {
          quick_list: {
            purchase_order: "PO {number}",
            invoice: "Invoice {number}",
            list_separator: ", ",
            contains: "Contains",
            items: "No items | {n} item | {n} items",
            items_summary: "No items | {n} item: {names} | {n} items: {names}",
            units: "No units | {n} unit | {n} units",
          },
        },
      },
    },
    shared: { checkout: { accepted_gifts: { gift_label: "Gift" } } },
  },
};
const i18n = createI18n({ legacy: false, locale: "en", messages, missingWarn: false, fallbackWarn: false });

const TOGGLE = '[data-test-id="order-CO-1-items-button"]';
const REORDER = '[data-test-id="order-CO-1-reorder-button"]';

enableAutoUnmount(afterEach);

beforeEach(() => {
  openModal.mockClear();
  browserTarget.value = "_self";
});

function lineItem(id: string, name: string, quantity = 1, isGift = false): OrderLineItemType {
  return { id, name, quantity, isGift } as OrderLineItemType;
}

function mountCard(
  overrides: Partial<CustomerOrderType> = {},
  props: Partial<InstanceType<typeof OrdersListCard>["$props"]> = {},
) {
  const order = {
    id: "order-1",
    number: "CO-1",
    createdDate: "2026-12-01T00:00:00Z",
    status: "New",
    statusDisplayValue: "Just received",
    customerName: "Jane Buyer",
    purchaseOrderNumber: "PO-77",
    inPayments: [{ number: "IN-5" }],
    currency: { code: "USD" },
    total: { amount: 3, formattedAmount: "$3.00", currency: { code: "USD" } },
    items: [lineItem("1", "Steel bolt", 2), lineItem("2", "Eyebolt M10", 5)],
    ...overrides,
  } as unknown as CustomerOrderType;

  return mount(OrdersListCard, {
    props: { order, orderScope: "private", ...props },
    attachTo: document.body,
    global: {
      plugins: [i18n],
      components: { VcItemCard, VcButton, VcBadge },
      stubs: {
        VcIcon: true,
        RouterLink: RouterLinkStub,
        VcPriceDisplay: true,
        OrderStatus: true,
        OrderLinesPreview: true,
        OrderThumbnails: true,
      },
    },
  });
}

const metaTexts = (wrapper: ReturnType<typeof mountCard>) =>
  wrapper
    .findComponent(VcItemCard)
    .props("meta")!
    .map((item) => item.text)
    .filter(Boolean);

// The card's link covers this part, but not the default slot: a tap on a photo there would not open the order.
const CARD_CONTEXT = "[data-test-id='item-card-context']";

describe("OrdersListCard", () => {
  it("links to the order and shows the whole status", () => {
    const wrapper = mountCard();
    const link = wrapper.findComponent(RouterLinkStub);

    expect(link.text()).toBe("CO-1");
    expect(link.props("to")).toEqual({ name: "OrderDetails", params: { orderId: "order-1" } });
    expect(wrapper.findComponent(OrderStatus).props()).toMatchObject({
      status: "New",
      displayValue: "Just received",
      wrap: true,
    });
  });

  it("opens the order where the store settings say", () => {
    expect(mountCard().findComponent(VcItemCard).props("target")).toBeUndefined();

    browserTarget.value = "_blank";

    expect(mountCard().findComponent(VcItemCard).props("target")).toBe("_blank");
  });

  it("names the PO in my orders and the buyer in all orders, with the invoice and the units in both", () => {
    expect(metaTexts(mountCard())).toEqual(["PO PO-77", "Invoice IN-5", "7 units"]);
    expect(metaTexts(mountCard({}, { orderScope: "organization" }))).toEqual(["Jane Buyer", "Invoice IN-5", "7 units"]);
  });

  it("names all the items, or the found ones when the keyword matches a product", () => {
    expect(mountCard().text()).toContain("2 items: Steel bolt, Eyebolt M10");

    const text = mountCard({ matchedLineItemIds: ["2"] }, { keyword: "eyebolt" }).text();

    expect(text).toContain("Contains");
    expect(text).toContain("Eyebolt M10");
    expect(text).not.toContain("Steel bolt");
  });

  it("names a gift the keyword found, marked as a gift, even in an order with only gifts", () => {
    const wrapper = mountCard(
      { items: [lineItem("gift", "Free sample", 1, true)], matchedLineItemIds: ["gift"] },
      { keyword: "sample" },
    );

    expect(wrapper.findComponent(VcBadge).text()).toBe("Gift");
    expect(wrapper.text()).toContain("Free sample");
    expect(wrapper.find(TOGGLE).exists()).toBe(false);
  });

  it("shows the photos of the items under the card's link, the found ones first", () => {
    const wrapper = mountCard({ matchedLineItemIds: ["2"] });
    const photos = wrapper.findComponent(OrderThumbnails);

    expect(wrapper.get(CARD_CONTEXT).element.contains(photos.element)).toBe(true);

    expect(photos.props("items").map((item) => item.id)).toEqual(["2", "1"]);
  });

  it("opens and closes the lines, the found ones first", async () => {
    const wrapper = mountCard({ matchedLineItemIds: ["2"] }, { keyword: "eyebolt" });
    const toggle = wrapper.get(TOGGLE);

    expect(toggle.text()).toBe("2 items");
    expect(toggle.attributes("aria-expanded")).toBe("false");
    expect(wrapper.findComponent(OrderLinesPreview).exists()).toBe(false);

    await toggle.trigger("click");

    const preview = wrapper.findComponent(OrderLinesPreview);
    expect(preview.props("items").map((item) => item.id)).toEqual(["2", "1"]);
    expect(preview.props("keyword")).toBe("eyebolt");
    expect(toggle.attributes("aria-expanded")).toBe("true");
    expect(document.getElementById(toggle.attributes("aria-controls")!)?.contains(preview.element)).toBe(true);

    await toggle.trigger("click");

    expect(wrapper.findComponent(OrderLinesPreview).exists()).toBe(false);
  });

  it("describes both buttons with the order number", () => {
    const wrapper = mountCard();

    for (const selector of [TOGGLE, REORDER]) {
      const id = wrapper.get(selector).attributes("aria-describedby")!;
      expect(document.getElementById(id)?.textContent).toBe("CO-1");
    }
  });

  it("opens the reorder popup, which hands the focus back to its button", async () => {
    const button = mountCard().get(REORDER);

    await button.trigger("click");

    expect(openModal).toHaveBeenCalledWith(
      expect.objectContaining({
        props: { order: expect.objectContaining({ number: "CO-1" }) },
        triggerElement: button.element,
      }),
    );
  });

  it("offers neither photos, reorder nor the lines of an order with only gifts", () => {
    const wrapper = mountCard({ items: [lineItem("gift", "Free sample", 1, true)] });

    expect(wrapper.findComponent(OrderThumbnails).exists()).toBe(false);
    expect(wrapper.find(REORDER).exists()).toBe(false);
    expect(wrapper.find(TOGGLE).exists()).toBe(false);
    expect(metaTexts(wrapper)).toEqual(["PO PO-77", "Invoice IN-5"]);
    expect(wrapper.text()).not.toContain("Free sample");
  });
});
