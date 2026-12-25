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

const QUOTED_PHRASE = /^"(.*)"$/s;

/** The keyword as the shopper reads it: a phrase typed in quotes, without its quotes and escapes. */
export function getKeywordText(keyword: string): string {
  const phrase = QUOTED_PHRASE.exec(keyword.trim())?.[1];

  return phrase === undefined ? keyword : phrase.replaceAll(/\\(.)/g, "$1");
}

// A quoted phrase is one term, as the search reads it; a plain keyword matches word by word.
function getKeywordWords(keyword: string): string[] {
  const text = getKeywordText(keyword).toLowerCase();

  return text === keyword.toLowerCase() ? text.split(/\s+/).filter(Boolean) : [text].filter(Boolean);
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
const MAX_TEXT_BEFORE_MATCH = 16;

/** Cuts a long beginning before the first match, so that the match stays in sight where the text is one clipped line. */
export function shortenTextBeforeMatch(segments: TextSegmentType[]): TextSegmentType[] {
  const [first, ...rest] = segments;

  if (!rest.length || first.matched || first.text.length <= MAX_TEXT_BEFORE_MATCH) {
    return segments;
  }

  const ending = first.text.slice(-MAX_TEXT_BEFORE_MATCH);
  const wholeWords = ending.replace(/^\S*\s+/, "");

  return [{ text: `…${wholeWords || ending}`, matched: false }, ...rest];
}

export function hasEveryKeywordWord(text: string, keyword: string): boolean {
  return getKeywordWords(keyword).every((word) => text.toLowerCase().includes(word));
}

export * from "./reorder";
