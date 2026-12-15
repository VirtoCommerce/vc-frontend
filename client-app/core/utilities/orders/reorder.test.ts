import { describe, expect, it } from "vitest";
import { getReorderLines, getReorderMaxQuantity, isReorderLineLimited } from "./reorder";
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
    placedPrice: money(10),
    ...overrides,
  };
}

describe("getReorderLines", () => {
  it("keeps the ordered quantity when the product allows it", () => {
    const [line] = getReorderLines([orderLine()], [product()]);

    expect(line.quantity).toBe(5);
    expect(line.unavailableReason).toBeUndefined();
    expect(line.priceChange).toBeUndefined();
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

  it("raises the quantity to the product minimum", () => {
    const [line] = getReorderLines([orderLine({ quantity: 1 })], [product({ minQuantity: 4 })]);

    expect(line.quantity).toBe(4);
    expect(isReorderLineLimited(line)).toBe(false);
  });

  it("marks a product missing from the catalog as unavailable", () => {
    const [line] = getReorderLines([orderLine()], []);

    expect(line.unavailableReason).toBe("unavailable");
  });

  it("marks an out-of-stock physical product as unavailable but not a digital one", () => {
    const outOfStock = { ...product().availabilityData, isInStock: false };
    const [physical] = getReorderLines([orderLine()], [product({ availabilityData: outOfStock })]);
    const [digital] = getReorderLines(
      [orderLine()],
      [product({ availabilityData: outOfStock, productType: "Digital" })],
    );

    expect(physical.unavailableReason).toBe("unavailable");
    expect(digital.unavailableReason).toBeUndefined();
  });

  it("marks a product without a price as unavailable", () => {
    const [line] = getReorderLines([orderLine()], [product({ price: { actual: money(0), list: money(0) } })]);

    expect(line.unavailableReason).toBe("unavailable");
  });

  it("asks to set up a configurable product on its page", () => {
    const [line] = getReorderLines([orderLine()], [product({ isConfigurable: true })]);

    expect(line.unavailableReason).toBe("configurable");
  });

  it("compares the current price with the price paid", () => {
    const [up] = getReorderLines([orderLine({ placedPrice: money(8) })], [product()]);
    const [down] = getReorderLines([orderLine({ placedPrice: money(12) })], [product()]);

    expect(up.priceChange).toBe("up");
    expect(down.priceChange).toBe("down");
  });

  it("does not compare prices in different currencies or hidden placed prices", () => {
    const [otherCurrency] = getReorderLines([orderLine({ placedPrice: money(8, "EUR") })], [product()]);
    const [hidden] = getReorderLines([orderLine({ placedPrice: money(8), showPlacedPrice: false })], [product()]);

    expect(otherCurrency.priceChange).toBeUndefined();
    expect(hidden.priceChange).toBeUndefined();
    expect(hidden.placedPrice).toBeUndefined();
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
