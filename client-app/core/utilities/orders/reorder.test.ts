import { describe, expect, it } from "vitest";
import { getReorderLines, getReorderMaxQuantity, getReorderPriceChange, isReorderLineLimited } from "./reorder";
import type { ReorderProductType } from "./reorder";
import type { MoneyType } from "@/core/api/graphql/types";

function money(amount: number, code = "USD"): MoneyType {
  return {
    amount,
    formattedAmount: `$${amount}`,
    formattedAmountWithoutCurrency: String(amount),
    currency: { code, symbol: "$" },
  } as MoneyType;
}

function product(overrides: Partial<ReorderProductType> = {}): ReorderProductType {
  return {
    id: "p1",
    slug: "p1",
    minQuantity: 1,
    maxQuantity: 0,
    packSize: 1,
    productType: "Physical",
    isConfigurable: false,
    availabilityData: { isActive: true, isAvailable: true, isBuyable: true, isInStock: true, availableQuantity: 100 },
    price: { actual: money(10), list: money(10) },
    ...overrides,
  };
}

function orderLine(overrides = {}) {
  return {
    id: "l1",
    productId: "p1",
    name: "Pepsi",
    sku: "PEP-1",
    imageUrl: "pepsi.png",
    quantity: 5,
    showPlacedPrice: true,
    price: money(12),
    placedPrice: money(10),
    ...overrides,
  };
}

describe("getReorderLines", () => {
  it("keeps the ordered quantity when the product allows it", () => {
    const [line] = getReorderLines([orderLine()], [product()]);

    expect(line.quantity).toBe(5);
    expect(line.unavailableReason).toBeUndefined();
  });

  it("limits the quantity to the stock and the max quantity", () => {
    const [byStock] = getReorderLines(
      [orderLine()],
      [product({ availabilityData: { ...product().availabilityData, availableQuantity: 3 } })],
    );
    const [byMax] = getReorderLines([orderLine()], [product({ maxQuantity: 2 })]);

    expect(byStock.quantity).toBe(3);
    expect(isReorderLineLimited(byStock)).toBe(true);
    expect(byMax.quantity).toBe(2);
  });

  it("does not count a quantity the customer lowered as limited", () => {
    const [line] = getReorderLines([orderLine({ quantity: 20 })], [product({ maxQuantity: 10 })]);

    expect(isReorderLineLimited(line)).toBe(true);
    expect(isReorderLineLimited({ ...line, quantity: 5 })).toBe(false);
  });

  it("merges order lines of the same product", () => {
    const lines = getReorderLines(
      [orderLine(), orderLine({ id: "l2", quantity: 3 }), orderLine({ id: "l3", productId: "p2" })],
      [product(), product({ id: "p2" })],
    );

    expect(lines.map(({ id, quantity }) => ({ id, quantity }))).toEqual([
      { id: "l1", quantity: 8 },
      { id: "l3", quantity: 5 },
    ]);
  });

  it("raises the quantity to the product minimum", () => {
    const [line] = getReorderLines([orderLine({ quantity: 1 })], [product({ minQuantity: 4 })]);

    expect(line.quantity).toBe(4);
    expect(isReorderLineLimited(line)).toBe(false);
  });

  it("marks a product missing from the catalog as unavailable", () => {
    const [line] = getReorderLines([orderLine()], []);

    expect(line.unavailableReason).toBe("unavailable");
  });

  it("marks a physical product with no stock as out of stock but not a digital one", () => {
    const outOfStock = { ...product().availabilityData, isInStock: false };
    const [physical] = getReorderLines([orderLine()], [product({ availabilityData: outOfStock })]);
    const [digital] = getReorderLines(
      [orderLine()],
      [product({ availabilityData: outOfStock, productType: "Digital" })],
    );

    expect(physical.unavailableReason).toBe("outOfStock");
    expect(digital.unavailableReason).toBeUndefined();
  });

  it("marks an active product with no stock as out of stock when the server also calls it not available", () => {
    const soldOut = { ...product().availabilityData, isAvailable: false, isInStock: false, availableQuantity: 0 };
    const [line] = getReorderLines([orderLine()], [product({ availabilityData: soldOut })]);

    expect(line.unavailableReason).toBe("outOfStock");
  });

  it.each([{ isActive: false }, { isBuyable: false }])(
    "keeps a product with no stock unavailable when it can no longer be bought: %o",
    (flags) => {
      const soldOut = { ...product().availabilityData, isAvailable: false, isInStock: false, availableQuantity: 0 };
      const [line] = getReorderLines([orderLine()], [product({ availabilityData: { ...soldOut, ...flags } })]);

      expect(line.unavailableReason).toBe("unavailable");
    },
  );

  it("marks a product in stock that the server calls not available as unavailable", () => {
    const notAvailable = { ...product().availabilityData, isAvailable: false };
    const [line] = getReorderLines([orderLine()], [product({ availabilityData: notAvailable })]);

    expect(line.unavailableReason).toBe("unavailable");
  });

  it("marks a product without a price as unavailable", () => {
    const [line] = getReorderLines([orderLine()], [product({ price: { actual: money(0), list: money(0) } })]);

    expect(line.unavailableReason).toBe("unavailable");
  });

  it("marks a product whose stock is below its minimum or pack size as unavailable", () => {
    const lowStock = { ...product().availabilityData, availableQuantity: 4 };
    const [belowMin] = getReorderLines([orderLine()], [product({ minQuantity: 10, availabilityData: lowStock })]);
    const [belowPack] = getReorderLines([orderLine()], [product({ packSize: 6, availabilityData: lowStock })]);

    expect(belowMin.unavailableReason).toBe("unavailable");
    expect(belowPack.unavailableReason).toBe("unavailable");
  });

  it("marks a backordered product with negative stock as unavailable", () => {
    const backordered = { ...product().availabilityData, availableQuantity: -3 };
    const [line] = getReorderLines([orderLine()], [product({ availabilityData: backordered })]);

    expect(line.unavailableReason).toBe("unavailable");
  });

  it("rounds the quantity down to whole packs within the stock", () => {
    const stock = { ...product().availabilityData, availableQuantity: 45 };
    const [line] = getReorderLines(
      [orderLine({ quantity: 100 })],
      [product({ packSize: 10, availabilityData: stock })],
    );

    expect(line.quantity).toBe(40);
    expect(line.unavailableReason).toBeUndefined();
    expect(isReorderLineLimited(line)).toBe(true);
  });

  it("raises the quantity to the smallest whole pack that meets the minimum", () => {
    const [line] = getReorderLines([orderLine({ quantity: 3 })], [product({ minQuantity: 15, packSize: 10 })]);

    expect(line.quantity).toBe(20);
  });

  it("marks a product as unavailable when no whole pack fits the minimum and the stock", () => {
    const stock = { ...product().availabilityData, availableQuantity: 18 };
    const [line] = getReorderLines(
      [orderLine()],
      [product({ minQuantity: 15, packSize: 10, availabilityData: stock })],
    );

    expect(line.unavailableReason).toBe("unavailable");
  });

  it("takes the price per item as the order shows it", () => {
    const [placed] = getReorderLines([orderLine()], [product()]);
    const [list] = getReorderLines([orderLine({ showPlacedPrice: false })], [product()]);

    expect(placed.paidPrice?.amount).toBe(10);
    expect(list.paidPrice?.amount).toBe(12);
  });

  it("asks to set up a configurable product on its page", () => {
    const [line] = getReorderLines([orderLine()], [product({ isConfigurable: true })]);

    expect(line.unavailableReason).toBe("configurable");
  });
});

describe("getReorderMaxQuantity", () => {
  it("returns the lower of the max quantity and the stock", () => {
    expect(getReorderMaxQuantity(product({ maxQuantity: 10 }))).toBe(10);
    expect(getReorderMaxQuantity(product({ maxQuantity: 0 }))).toBe(100);
  });

  it("returns undefined when there is no limit", () => {
    const noStock = { ...product().availabilityData, availableQuantity: 0 };

    expect(getReorderMaxQuantity(product({ maxQuantity: 0, availabilityData: noStock }))).toBeUndefined();
  });
});

describe("getReorderPriceChange", () => {
  it("compares the price per item now with the one in the order", () => {
    expect(getReorderPriceChange(money(10), money(11))).toBe("up");
    expect(getReorderPriceChange(money(10), money(9))).toBe("down");
    expect(getReorderPriceChange(money(10), money(10))).toBeUndefined();
  });

  it("does not compare prices in different currencies or a missing price", () => {
    expect(getReorderPriceChange(money(10), money(11, "EUR"))).toBeUndefined();
    expect(getReorderPriceChange(undefined, money(11))).toBeUndefined();
    expect(getReorderPriceChange(money(10), undefined)).toBeUndefined();
  });
});
