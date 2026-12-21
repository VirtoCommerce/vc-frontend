import { useNow } from "@vueuse/core";
import { useI18n } from "vue-i18n";
import { useThemeContext } from "@/core/composables";
import { groupByVendor, prepareLineItems, splitLineItemsByCurrency } from "@/core/utilities";
import type { LineItemType, OrderLineItemType } from "@/core/api/graphql/types";
import type { PrintDocumentItemGroupType } from "@/shared/common/types";

// A tab left open overnight still prints today's date.
const NOW_INTERVAL = 60_000;

/** The current time for a printed document, kept fresh while the tab stays open. */
export function usePrintDate() {
  return useNow({ interval: NOW_INTERVAL });
}

/** The item groups of a business document, as the screen groups them: by vendor when enabled, then by currency. */
export function usePrintDocumentGroups() {
  const { t } = useI18n();
  const { themeContext } = useThemeContext();

  function getGroups<T extends LineItemType | OrderLineItemType>(
    items: T[],
    mainCurrencyCode: string | undefined,
  ): PrintDocumentItemGroupType[] {
    const { mainCurrencyItems, otherCurrencyGroups } = splitLineItemsByCurrency(items, mainCurrencyCode);

    const mainGroups: PrintDocumentItemGroupType[] = themeContext.value?.settings?.line_items_group_by_vendor_enabled
      ? groupByVendor(mainCurrencyItems).map((group, index) => ({
          id: group.vendor?.id ?? `no-vendor-${index}`,
          title: t("common.labels.vendor_name", { name: group.vendor?.name ?? t("common.labels.not_available") }),
          items: prepareLineItems(group.items),
        }))
      : [{ id: "main", items: prepareLineItems(mainCurrencyItems) }];

    return [
      ...mainGroups,
      ...otherCurrencyGroups.map((group) => ({
        id: group.currencyCode,
        title: t("common.labels.products_in_currency", { currency: group.currencyCode }),
        items: prepareLineItems(group.items),
      })),
    ];
  }

  return { getGroups };
}
