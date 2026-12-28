import { describe, expect, it, vi } from "vitest";
import { useQuoteItemTotal } from "./useQuoteItemTotal";
import type { QuoteItemType } from "../api/graphql/types";

vi.mock("vue-i18n", () => ({
  useI18n: () => ({
    n: (value: number, options: { currency?: string }) => `${value} ${options.currency ?? "store currency"}`,
  }),
}));

describe("useQuoteItemTotal", () => {
  it("formats the amount in the quote's own currency", () => {
    const item = {
      selectedTierPrice: { quantity: 10, price: { amount: 80, currency: { code: "EUR" } } },
    } as unknown as QuoteItemType;

    expect(useQuoteItemTotal().getQuoteItemTotal(item)).toMatchObject({ amount: 800, formattedAmount: "800 EUR" });
  });

  it("has no amount without a chosen tier", () => {
    expect(useQuoteItemTotal().getQuoteItemTotal({} as QuoteItemType)).toBeUndefined();
  });
});
