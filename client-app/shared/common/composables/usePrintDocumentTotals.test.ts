import { beforeEach, describe, expect, it, vi } from "vitest";
import { PENDING_AMOUNT, usePrintDocumentTotals } from "./usePrintDocumentTotals";
import type { MoneyType } from "@/core/api/graphql/types";

vi.mock("vue-i18n", () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key} ${JSON.stringify(params)}` : key),
  }),
}));

function money(amount: number, code = "USD"): MoneyType {
  return { amount, formattedAmount: `${code} ${amount}`, currency: { code } } as MoneyType;
}

describe("usePrintDocumentTotals", () => {
  let getTotals: ReturnType<typeof usePrintDocumentTotals>["getTotals"];

  beforeEach(() => {
    vi.clearAllMocks();
    ({ getTotals } = usePrintDocumentTotals());
  });

  it("leaves out a zero discount", () => {
    const totals = getTotals({ subTotal: money(10), discountTotal: money(0), total: money(10), totalLabel: "Total" });

    expect(totals.map((total) => total.id)).toEqual(["subtotal", "total"]);
  });

  it("prints a discount as a deducted amount", () => {
    const totals = getTotals({ discountTotal: money(3), totalLabel: "Total" });

    expect(totals).toEqual([{ id: "discount", label: "common.labels.discount", value: money(3), deducted: true }]);
  });

  it("prints an amount not known yet as text", () => {
    const totals = getTotals({ shipping: PENDING_AMOUNT, tax: money(2), totalLabel: "Total" });

    expect(totals).toEqual([
      { id: "shipping", label: "common.labels.shipping", text: "shared.print_document.calculated_at_checkout" },
      { id: "tax", label: "shared.print_document.sales_tax", value: money(2) },
    ]);
  });

  it("leaves out shipping when there is nothing to ship", () => {
    const totals = getTotals({ shipping: undefined, total: money(5), totalLabel: "Total" });

    expect(totals.map((total) => total.id)).toEqual(["total"]);
  });

  it("puts the grand total before one total per other currency", () => {
    const totals = getTotals({ total: money(5), totalLabel: "Total (USD)", otherTotals: [money(7, "EUR")] });

    expect(totals).toEqual([
      { id: "total", label: "Total (USD)", value: money(5), grand: true },
      {
        id: "total-EUR",
        label: 'common.labels.total_in_currency {"currency":"EUR"}',
        value: money(7, "EUR"),
      },
    ]);
  });
});
