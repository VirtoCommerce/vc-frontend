import { describe, it, expect, beforeEach, vi } from "vitest";
import type {
  BulkLineItemFragment,
  CartType,
  CustomerOrderType,
  LineItemType,
  OrderLineItemType,
  Product,
} from "@/core/api/graphql/types";

const hoisted = vi.hoisted(() => ({
  currentCurrencyRef: { value: { code: "USD" } },
  themeContextRef: { value: { storeName: "Test Store" } },
}));

vi.mock("@/core/composables/useCurrency", () => ({
  useCurrency: () => ({ currentCurrency: hoisted.currentCurrencyRef }),
}));

vi.mock("@/core/composables/useThemeContext", () => ({
  useThemeContext: () => ({ themeContext: hoisted.themeContextRef }),
}));

vi.mock("@/core/globals", () => ({
  globals: { currencyCode: "USD" },
}));

const { createAnalyticsEvents } = await import("./events");

function buildOrderLineItem(overrides: Partial<OrderLineItemType> = {}): OrderLineItemType {
  return {
    id: "li-1",
    sku: "SKU-LI-1",
    name: "Line Item 1",
    vendor: { name: "Acme Co" },
    placedPrice: { amount: 50, currency: { code: "USD" } },
    price: { amount: 50, currency: { code: "USD" } },
    listPrice: { amount: 50, currency: { code: "USD" } },
    discountAmount: { amount: 0, currency: { code: "USD" } },
    quantity: 1,
    discounts: [],
    product: { breadcrumbs: [] },
    ...overrides,
  } as unknown as OrderLineItemType;
}

function buildOrder(overrides: Partial<CustomerOrderType> = {}): CustomerOrderType {
  return {
    id: "order-uuid-1",
    number: "ORD-12345",
    currency: { code: "USD" },
    total: { amount: 150 },
    subTotal: { amount: 100 },
    taxTotal: { amount: 20 },
    shippingTotal: { amount: 30 },
    coupons: ["SAVE10"],
    items: [
      buildOrderLineItem({ id: "li-1", sku: "SKU-A", name: "Product A", quantity: 1 }),
      buildOrderLineItem({ id: "li-2", sku: "SKU-B", name: "Product B", quantity: 2 }),
    ],
    ...overrides,
  } as unknown as CustomerOrderType;
}

function buildProduct(overrides: Partial<Product> = {}): Product {
  return {
    code: "SKU-1",
    name: "Test Product",
    vendor: { name: "Acme Co" },
    brandName: "Acme Brand",
    properties: [],
    price: {
      list: { amount: 99.99 },
      actual: { amount: 99.99 },
      discountAmount: { amount: 0 },
    },
    breadcrumbs: [],
    ...overrides,
  } as unknown as Product;
}

describe("createAnalyticsEvents", () => {
  const send = vi.fn();
  const events = createAnalyticsEvents(send);

  function sent(): [string, Record<string, unknown>] {
    return send.mock.calls[0] as [string, Record<string, unknown>];
  }

  beforeEach(() => {
    send.mockReset();
    hoisted.currentCurrencyRef.value = { code: "USD" };
  });

  it("sends view_item_list with the item shape, the list context and no event-level currency", async () => {
    await events.viewItemList!([buildProduct({ code: "SKU-A" })], {
      item_list_id: "list-1",
      item_list_name: "List One",
      currency: "EUR",
    });

    const [eventName, payload] = sent();
    expect(eventName).toBe("view_item_list");
    expect(payload).not.toHaveProperty("currency");
    expect(payload.items_count).toBe(1);
    expect(payload.items).toEqual([
      expect.objectContaining({
        index: 0,
        item_id: "SKU-A",
        currency: "EUR",
        item_list_id: "list-1",
        item_list_name: "List One",
      }),
    ]);
  });

  it("gives a selected cart line its position and list, not the event", async () => {
    const lineItem = { ...buildOrderLineItem({ sku: "SKU-L" }), productId: "P-1" } as unknown as LineItemType;

    await events.selectItem!(lineItem, { item_list_id: "cart", index: 1 });

    const [eventName, payload] = sent();
    expect(eventName).toBe("select_item");
    expect(payload).not.toHaveProperty("index");
    expect(payload.items).toEqual([expect.objectContaining({ item_id: "SKU-L", index: 1, item_list_id: "cart" })]);
  });

  it("sends view_item with the value and the currency on the item too", async () => {
    await events.viewItem!(buildProduct());

    const [eventName, payload] = sent();
    expect(eventName).toBe("view_item");
    expect(payload.currency).toBe("USD");
    expect(payload.value).toBeCloseTo(99.99);
    expect((payload.items as { currency: string }[])[0].currency).toBe("USD");
  });

  it("values a product paid in points in points, with the event in them too", async () => {
    const inPoints = buildProduct({
      price: { list: { amount: 500 }, actual: { amount: 500 }, currency: "PTS" },
    } as unknown as Partial<Product>);

    await events.viewItem!(inPoints);
    await events.addItemToWishList!(inPoints);
    await events.addItemToCart!(inPoints, 2);

    expect(send.mock.calls.map(([, payload]) => payload as unknown)).toMatchObject([
      { currency: "PTS", value: 500, items: [{ currency: "PTS" }] },
      { currency: "PTS", value: 500, items: [{ currency: "PTS" }] },
      { currency: "PTS", value: 1000, items: [{ currency: "PTS" }] },
    ]);
  });

  it("values add_to_cart by the configured price and quantity", async () => {
    await events.addItemToCart!(buildProduct(), 3, { configuredPrice: { list: 100, actual: 80 } });

    const [eventName, payload] = sent();
    expect(eventName).toBe("add_to_cart");
    expect(payload).toMatchObject({ currency: "USD", value: 240 });
    expect(payload).not.toHaveProperty("configuredPrice");
    expect(payload.items).toEqual([expect.objectContaining({ currency: "USD", price: 80, discount: 20, quantity: 3 })]);
  });

  it("leaves the value of add_to_cart out when the quantity or the price is not known", async () => {
    await events.addItemToCart!(buildProduct());
    await events.addItemToCart!(buildProduct({ price: undefined }), 2);
    await events.addItemToCart!(buildProduct(), 2, { configuredPrice: { list: 0, actual: 0 } });

    for (const [, payload] of send.mock.calls as [string, Record<string, unknown>][]) {
      expect(payload.value).toBeUndefined();
    }
    expect((send.mock.calls[0] as [string, { items: { quantity?: number }[] }])[1].items[0].quantity).toBeUndefined();
  });

  it("leaves it out for several products, which come without quantities, and keeps each one's price", async () => {
    await events.addItemsToCart!([buildProduct({ code: "SKU-A" }), buildProduct({ code: "SKU-B" })]);

    const [eventName, payload] = sent();
    expect(eventName).toBe("add_to_cart");
    expect(payload.value).toBeUndefined();
    expect(payload).toMatchObject({ currency: "USD", items_count: 2 });
    expect(payload.items).toEqual([
      expect.objectContaining({ item_id: "SKU-A", price: 99.99 }),
      expect.objectContaining({ item_id: "SKU-B", price: 99.99 }),
    ]);
    expect((payload.items as object[]).every((item) => !("quantity" in item))).toBe(true);
  });

  it("values a bulk order by what every line is sold for, and not at all when a line has no price", async () => {
    const line = (sku: string, list: number, discount: number, quantity: number): BulkLineItemFragment =>
      ({
        sku,
        name: sku,
        quantity,
        listPrice: { amount: list },
        discountAmount: { amount: discount },
      }) as unknown as BulkLineItemFragment;

    await events.addBulkItemsToCart!([line("SKU-A", 12.1, 2.1, 5), line("SKU-B", 20, 0, 3)]);
    await events.addBulkItemsToCart!([line("SKU-A", 10, 0, 5), line("SKU-B", 0, 0, 3)]);

    const [[, priced], [, unpriced]] = send.mock.calls as [string, Record<string, unknown>][];
    expect(priced).toMatchObject({ value: 110, items: [{ price: 10, discount: 2.1 }, { price: 20 }] });
    expect(unpriced.value).toBeUndefined();
  });

  it.each(["beginCheckout", "clearCart", "viewCart", "addPaymentInfo"] as const)(
    "values %s by the items it names, without shipping, tax and what the cart has besides them",
    async (busEvent) => {
      const line = (sku: string, price: number, quantity: number) =>
        buildOrderLineItem({ sku, quantity, placedPrice: { amount: price, currency: { code: "USD" } } } as object);
      const cart = {
        currency: { code: "USD" },
        total: { amount: 999 },
        subTotal: { amount: 500 },
        items: [line("SKU-A", 8, 3), line("SKU-B", 20, 1)],
      } as unknown as CartType;

      await events[busEvent]!(cart);

      expect(sent()[1]).toMatchObject({ value: 44, items: [{ price: 8, quantity: 3 }, { price: 20 }] });
    },
  );

  it.each(["beginCheckout", "clearCart", "viewCart", "addPaymentInfo", "purchase", "placeOrder"] as const)(
    "leaves lines in another currency out of the value of %s, unless all are and no order names its own",
    async (busEvent) => {
      const isOrder = busEvent === "purchase" || busEvent === "placeOrder";
      const line = (code: string, price: number) =>
        buildOrderLineItem({ placedPrice: { amount: price, currency: { code } } } as object);
      const withItems = (items: OrderLineItemType[]) =>
        ({ currency: { code: "USD" }, items }) as unknown as CartType & CustomerOrderType;

      await events[busEvent]!(withItems([line("PTS", 500), line("USD", 20)]));
      await events[busEvent]!(withItems([line("PTS", 500)]));

      const [[, mixed], [, inPoints]] = send.mock.calls as [string, Record<string, unknown>][];
      expect(mixed).toMatchObject({ currency: "USD", value: 20, items: [{ currency: "PTS" }, { currency: "USD" }] });
      expect(inPoints).toMatchObject(isOrder ? { currency: "USD", value: undefined } : { currency: "PTS", value: 500 });
    },
  );

  it("leaves them out of the value of the lines added in bulk or removed too", async () => {
    const added = (code: string, amount: number) =>
      ({
        sku: code,
        quantity: 1,
        listPrice: { amount, currency: { code } },
        discountAmount: { amount: 0 },
      }) as BulkLineItemFragment;
    const removed = (code: string, amount: number) =>
      buildOrderLineItem({ placedPrice: { amount, currency: { code } } } as object) as unknown as LineItemType;

    await events.addBulkItemsToCart!([added("USD", 20), added("PTS", 500)]);
    await events.removeItemsFromCart!([removed("USD", 20), removed("PTS", 500)]);
    await events.addBulkItemsToCart!([added("PTS", 500)]);
    await events.removeItemsFromCart!([removed("PTS", 500)]);

    expect(send.mock.calls.map(([, payload]) => payload as unknown)).toMatchObject([
      { currency: "USD", value: 20 },
      { currency: "USD", value: 20 },
      { currency: "PTS", value: 500 },
      { currency: "PTS", value: 500 },
    ]);
  });

  it("counts a cart without lines as 0", async () => {
    await events.viewCart!({ currency: { code: "USD" }, items: [] } as unknown as CartType);

    expect(sent()[1]).toMatchObject({ currency: "USD", value: 0 });
  });

  it("sends purchase and place_order keyed by the order id with what its items were sold for as value", async () => {
    await events.purchase!(buildOrder());
    await events.placeOrder!(buildOrder());

    expect(send).toHaveBeenNthCalledWith(
      1,
      "purchase",
      expect.objectContaining({ transaction_id: "order-uuid-1", value: 150, items_count: 2 }),
    );
    expect(send).toHaveBeenNthCalledWith(
      2,
      "place_order",
      expect.objectContaining({ transaction_id: "order-uuid-1", value: 150 }),
    );
  });

  it("sends search with the visible items as CSV", async () => {
    await events.search!("printer", [{ code: "A" }, { code: "B" }], 12);

    expect(send).toHaveBeenCalledWith("search", { search_term: "printer", items_count: 12, visible_items: "A, B" });
  });

  it("sends the quantity a cart line was changed to and the one it had", async () => {
    await events.updateCartItem!("SKU-A", 5, 2, { source_block: "cart" });

    expect(send).toHaveBeenCalledExactlyOnceWith("update_cart_item", {
      source_block: "cart",
      item_id: "SKU-A",
      new_quantity: 5,
      previous_quantity: 2,
    });
  });

  // At once, not in a promise: the bus catches and logs only what is thrown while it calls the handler.
  it("throws to the bus, and sends nothing, when a payload cannot be built", () => {
    expect(() => events.beginCheckout!(undefined as never)).toThrow(TypeError);
    expect(send).not.toHaveBeenCalled();
  });
});
