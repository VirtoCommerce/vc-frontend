// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  getDisplayTotals,
  getKeywordWords,
  isLineItemMatched,
  sortLineItemsByKeyword,
  splitTextByKeyword,
} from "./index";
import type { CustomerOrderType, MoneyType, OrderTotalType } from "@/core/api/graphql/types";

function money(code: string, amount = 100): MoneyType {
  return {
    amount,
    formattedAmount: `${amount} ${code}`,
    formattedAmountWithoutCurrency: `${amount}`,
    currency: { code, symbol: code },
  } as MoneyType;
}

function orderTotal(code: string, isDefault: boolean): OrderTotalType {
  return {
    isDefaultTotalCurrency: isDefault,
    total: money(code),
    subTotal: money(code),
    discountTotal: money(code),
    taxTotal: money(code),
  };
}

describe("getDisplayTotals", () => {
  it("returns per-currency totals with the default currency first", () => {
    const order = {
      total: money("USD"),
      orderTotals: [orderTotal("EUR", false), orderTotal("USD", true)],
    } as CustomerOrderType;

    const result = getDisplayTotals(order);

    expect(result.map((t) => t.currency.code)).toEqual(["USD", "EUR"]);
  });

  it("keeps the default currency first even when it is already first", () => {
    const order = {
      total: money("USD"),
      orderTotals: [orderTotal("USD", true), orderTotal("EUR", false)],
    } as CustomerOrderType;

    expect(getDisplayTotals(order).map((t) => t.currency.code)).toEqual(["USD", "EUR"]);
  });

  it("falls back to the order total when orderTotals is empty", () => {
    const order = { total: money("USD"), orderTotals: [] } as unknown as CustomerOrderType;

    expect(getDisplayTotals(order)).toEqual([order.total]);
  });

  it("falls back to the order total when orderTotals is undefined", () => {
    const order = { total: money("USD") } as CustomerOrderType;

    expect(getDisplayTotals(order)).toEqual([order.total]);
  });

  it("ignores null entries in orderTotals", () => {
    const order = {
      total: money("USD"),
      orderTotals: [null, orderTotal("USD", true)],
    } as unknown as CustomerOrderType;

    expect(getDisplayTotals(order).map((t) => t.currency.code)).toEqual(["USD"]);
  });

  it("returns an empty array when there is neither total nor orderTotals", () => {
    const order = {} as CustomerOrderType;

    expect(getDisplayTotals(order)).toEqual([]);
  });

  it("does not mutate the original orderTotals order", () => {
    const totals = [orderTotal("EUR", false), orderTotal("USD", true)];
    const order = { total: money("USD"), orderTotals: totals } as CustomerOrderType;

    getDisplayTotals(order);

    // The source array must keep its original ordering (sort runs on a filtered copy).
    expect(totals.map((t) => t.total.currency.code)).toEqual(["EUR", "USD"]);
  });
});

describe("getKeywordWords", () => {
  it("splits the keyword into lower-case words", () => {
    expect(getKeywordWords("  Cola   CRATE ")).toEqual(["cola", "crate"]);
  });

  it("returns no words for a blank keyword", () => {
    expect(getKeywordWords("   ")).toEqual([]);
  });
});

describe("isLineItemMatched", () => {
  const item = { name: "Cola Zero crate", sku: "CZ-24" };

  it("matches when every word is in the name", () => {
    expect(isLineItemMatched(item, ["cola", "crate"])).toBe(true);
  });

  it("matches a word found in the SKU", () => {
    expect(isLineItemMatched(item, ["cola", "cz-24"])).toBe(true);
  });

  it("does not match when one word is missing from the line", () => {
    expect(isLineItemMatched(item, ["cola", "bottle"])).toBe(false);
  });

  it("does not match without words", () => {
    expect(isLineItemMatched(item, [])).toBe(false);
  });
});

describe("sortLineItemsByKeyword", () => {
  const water = { id: "1", name: "Water", sku: "W-1" };
  const cola = { id: "2", name: "Cola", sku: "C-1" };
  const colaZero = { id: "3", name: "Cola Zero", sku: "C-2" };

  it("puts matched lines first and keeps the order inside each group", () => {
    expect(sortLineItemsByKeyword([water, cola, colaZero], "cola")).toEqual([cola, colaZero, water]);
  });

  it("keeps the lines as they are without a match", () => {
    const items = [water, cola];

    expect(sortLineItemsByKeyword(items, "juice")).toBe(items);
  });

  it("keeps the lines as they are without a keyword", () => {
    const items = [water, cola];

    expect(sortLineItemsByKeyword(items, "")).toBe(items);
  });
});

describe("splitTextByKeyword", () => {
  it("marks every occurrence of every word, case-insensitively", () => {
    expect(splitTextByKeyword("Cola Zero crate", "crate COLA")).toEqual([
      { text: "Cola", matched: true },
      { text: " Zero ", matched: false },
      { text: "crate", matched: true },
    ]);
  });

  it("treats regular expression characters as text", () => {
    expect(splitTextByKeyword("Box (12)", "(12)")).toEqual([
      { text: "Box ", matched: false },
      { text: "(12)", matched: true },
    ]);
  });

  it("returns the whole text unmarked without a keyword", () => {
    expect(splitTextByKeyword("Cola", " ")).toEqual([{ text: "Cola", matched: false }]);
  });

  it("prefers the longer word when one word starts another", () => {
    expect(splitTextByKeyword("Cola", "co cola")).toEqual([{ text: "Cola", matched: true }]);
  });
});
