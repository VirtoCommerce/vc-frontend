import { escapeRegExp } from "lodash-es";
import type { CustomerOrderType, MoneyType, OrderTotalType } from "@/core/api/graphql/types";

// Totals to show in the Total column/cell: the primary-currency total first, then the rest.
// Falls back to the order's single total when per-currency totals are unavailable.
export function getDisplayTotals(order: CustomerOrderType): MoneyType[] {
  const totals = order.orderTotals?.filter((total): total is OrderTotalType => !!total) ?? [];

  if (!totals.length) {
    return order.total ? [order.total] : [];
  }

  totals.sort((a, b) => Number(b.isDefaultTotalCurrency) - Number(a.isDefaultTotalCurrency));

  return totals.map((total) => total.total);
}

export type TextSegmentType = {
  text: string;
  matched: boolean;
};

function getKeywordWords(keyword: string): string[] {
  return keyword.toLowerCase().split(/\s+/).filter(Boolean);
}

export function splitTextByKeyword(text: string, keyword: string): TextSegmentType[] {
  const words = getKeywordWords(keyword);

  if (!text || !words.length) {
    return [{ text, matched: false }];
  }

  // Longest first, so a word that starts another one does not cut the longer match short.
  const alternatives = [...words].sort((a, b) => b.length - a.length).map((word) => escapeRegExp(word));
  const pattern = new RegExp(`(${alternatives.join("|")})`, "gi");

  return text
    .split(pattern)
    .filter(Boolean)
    .map((part) => ({ text: part, matched: words.includes(part.toLowerCase()) }));
}
export * from "./reorder";
