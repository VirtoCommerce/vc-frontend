// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  getDisplayTotals,
  getKeywordText,
  hasEveryKeywordWord,
  shortenTextBeforeMatch,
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

describe("getKeywordText", () => {
  it("drops the quotes and escapes of a quoted phrase", () => {
    expect(getKeywordText(String.raw`"AB \"12\" (x)"`)).toBe('AB "12" (x)');
  });

  it("returns a plain keyword unchanged", () => {
    expect(getKeywordText("cola zero")).toBe("cola zero");
  });
});

describe("splitTextByKeyword with a quoted phrase", () => {
  it("matches the phrase as a whole", () => {
    expect(splitTextByKeyword("Bolt AB 12 (x) steel", '"AB 12 (x)"')).toEqual([
      { text: "Bolt ", matched: false },
      { text: "AB 12 (x)", matched: true },
      { text: " steel", matched: false },
    ]);
  });
});

describe("shortenTextBeforeMatch", () => {
  function shorten(text: string, keyword: string): string {
    return shortenTextBeforeMatch(splitTextByKeyword(text, keyword))
      .map((segment) => (segment.matched ? `[${segment.text}]` : segment.text))
      .join("");
  }

  it("cuts a long beginning at a word and keeps the match and what follows it", () => {
    expect(shorten("Heavy duty stainless steel marine eyebolt M10", "eyebolt")).toBe("…steel marine [eyebolt] M10");
  });

  it("cuts inside a word when the match follows one long word", () => {
    expect(shorten("ABCDEFGHIJKLMNOPQRSTUVWXYZ-10", "-10")).toBe("…KLMNOPQRSTUVWXYZ[-10]");
  });

  it.each([
    { text: "Steel eyebolt", keyword: "eyebolt", expected: "Steel [eyebolt]" },
    {
      text: "Eyebolt of stainless steel for marine use",
      keyword: "eyebolt",
      expected: "[Eyebolt] of stainless steel for marine use",
    },
    { text: "Heavy duty stainless steel anchor", keyword: "eyebolt", expected: "Heavy duty stainless steel anchor" },
  ])("leaves $text as it is for $keyword", ({ text, keyword, expected }) => {
    expect(shorten(text, keyword)).toBe(expected);
  });
});

describe("hasEveryKeywordWord", () => {
  it.each([
    { text: "Eyebolt M10", keyword: "m10 eyebolt", expected: true },
    { text: "Eyebolt M10", keyword: "eyebolt EB-10", expected: false },
    { text: "Eyebolt M10", keyword: '"eyebolt m10"', expected: true },
    { text: "Eyebolt M10", keyword: '"m10 eyebolt"', expected: false },
  ])("is $expected for $keyword in $text", ({ text, keyword, expected }) => {
    expect(hasEveryKeywordWord(text, keyword)).toBe(expected);
  });
});
