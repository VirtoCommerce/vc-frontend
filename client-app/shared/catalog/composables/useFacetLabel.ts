import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useCurrency } from "@/core/composables/useCurrency";
import { PRICE_FACET_NAME } from "@/shared/catalog/constants/catalog";
import { useLoyaltyCatalogCurrency } from "./useLoyaltyCatalogCurrency";
import type { FacetItemType } from "@/core/types";
import type { Ref } from "vue";

/**
 * A price facet with no label set comes labelled with its field name, "price": the heading then names the price in the
 * shopper's language and the currency. A label the store set stays, and so does the label of any other facet.
 */
export function useFacetLabel(facet: Ref<FacetItemType>) {
  const { t } = useI18n();
  const { currentCurrency } = useCurrency();
  // A loyalty catalog searches in its own currency, so the facet's numbers come in that one.
  const loyaltyCurrencyCode = useLoyaltyCatalogCurrency();

  return computed(() => {
    if (facet.value.paramName.toLowerCase() !== PRICE_FACET_NAME) {
      return facet.value.label;
    }

    const priceLabel =
      facet.value.label.toLowerCase() === PRICE_FACET_NAME ? t("common.labels.price") : facet.value.label;
    const currencyCode = loyaltyCurrencyCode.value || currentCurrency.value.code;

    return currencyCode
      ? t("shared.catalog.price_filter.heading", { label: priceLabel, currency: currencyCode })
      : priceLabel;
  });
}
