import { useI18n } from "vue-i18n";
import type { QuoteItemType } from "../api/graphql/types";
import type { MoneyType } from "@/core/api/graphql/types";

/**
 * A quote line's amount: the quoted tier's price times its quantity. The quote item has no line total of its own,
 * so it is computed and formatted in the quote's currency.
 */
export function useQuoteItemTotal() {
  const { n } = useI18n();

  function getQuoteItemTotal(item: QuoteItemType): MoneyType | undefined {
    const price = item.selectedTierPrice?.price;

    if (!price) {
      return undefined;
    }

    const amount = price.amount * (item.selectedTierPrice?.quantity ?? 0);

    return { ...price, amount, formattedAmount: n(amount, { key: "currency", currency: price.currency.code }) };
  }

  return { getQuoteItemTotal };
}
