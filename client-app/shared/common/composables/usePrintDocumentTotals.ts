import { useI18n } from "vue-i18n";
import type { MoneyType } from "@/core/api/graphql/types";
import type { PrintDocumentTotalType } from "@/shared/common/types";

/** An amount the document can't state yet, such as shipping before a method is chosen. */
export const PENDING_AMOUNT = "pending";

export type PrintDocumentSumsType = {
  subTotal?: MoneyType;
  discountTotal?: MoneyType;
  /** Left out for a document with nothing to ship. */
  shipping?: MoneyType | typeof PENDING_AMOUNT;
  tax?: MoneyType | typeof PENDING_AMOUNT;
  total?: MoneyType;
  /** The total's label, which names the currency, such as "Total (USD)". */
  totalLabel: string;
  /** Totals of items priced in other currencies, one per currency. */
  otherTotals?: MoneyType[];
};

/** The totals block of a business document: discount only when there is one, sales tax stated on its own line. */
export function usePrintDocumentTotals() {
  const { t } = useI18n();

  function toAmount(value: MoneyType | typeof PENDING_AMOUNT): Pick<PrintDocumentTotalType, "value" | "text"> {
    return value === PENDING_AMOUNT ? { text: t("shared.print_document.calculated_at_checkout") } : { value };
  }

  function getTotals(sums: PrintDocumentSumsType): PrintDocumentTotalType[] {
    const totals: PrintDocumentTotalType[] = [];

    if (sums.subTotal) {
      totals.push({ id: "subtotal", label: t("common.labels.subtotal"), value: sums.subTotal });
    }

    if (sums.discountTotal?.amount) {
      totals.push({ id: "discount", label: t("common.labels.discount"), value: sums.discountTotal, deducted: true });
    }

    if (sums.shipping) {
      totals.push({ id: "shipping", label: t("common.labels.shipping"), ...toAmount(sums.shipping) });
    }

    if (sums.tax) {
      totals.push({ id: "tax", label: t("shared.print_document.sales_tax"), ...toAmount(sums.tax) });
    }

    if (sums.total) {
      totals.push({ id: "total", label: sums.totalLabel, value: sums.total, grand: true });
    }

    sums.otherTotals?.forEach((total) => {
      totals.push({
        id: `total-${total.currency.code}`,
        label: t("common.labels.total_in_currency", { currency: total.currency.code }),
        value: total,
      });
    });

    return totals;
  }

  return { getTotals };
}
