import { computed, readonly, ref, shallowRef } from "vue";
import { getChildCategories } from "@/core/api/graphql/catalog";
import { useCurrency } from "@/core/composables/useCurrency";
import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { useThemeContext } from "@/core/composables/useThemeContext";
import { MODULE_XAPI_KEYS } from "@/core/constants/modules";
import {
  getFilterExpressionForCategorySubtree,
  getFilterExpressionForInStockVariations,
  getFilterExpressionForZeroPrice,
  Logger,
} from "@/core/utilities";
import type { Category } from "@/core/api/graphql/types";

/** The categories `slugs` names first, in that order, then the rest in the catalog's own order. */
export function orderBySlugs(categories: Category[], slugs: readonly string[]): Category[] {
  const rank = (category: Category) => {
    const index = slugs.indexOf(category.slug ?? "");

    return index === -1 ? slugs.length : index;
  };

  return categories
    .map((category, index) => ({ category, index }))
    .sort((a, b) => rank(a.category) - rank(b.category) || a.index - b.index)
    .map(({ category }) => category);
}

/**
 * The store catalog's top-level categories with their children, the same query the catalog menu runs. No catalog id:
 * `slugs` only orders them, so a catalog without those slugs still fills the tiles.
 */
export function useDemoHomeCategories(options: { slugs: readonly string[]; count: number }) {
  const { themeContext } = useThemeContext();
  const { currentCurrency } = useCurrency();
  const { getSettingValue } = useModuleSettings(MODULE_XAPI_KEYS.MODULE_ID);

  const loading = ref(true);
  const categories = shallowRef<Category[]>([]);

  // The catalog menu's filter: no empty categories unless the store shows them.
  function getProductFilter(): string | undefined {
    if (getSettingValue(MODULE_XAPI_KEYS.CATALOG_EMPTY_CATEGORIES_ENABLED)) {
      return undefined;
    }

    const { catalogId, settings } = themeContext.value;

    return [
      getFilterExpressionForCategorySubtree({ catalogId }),
      getFilterExpressionForZeroPrice(!!settings.zero_price_product_enabled, currentCurrency.value.code),
      getFilterExpressionForInStockVariations(true),
    ]
      .filter(Boolean)
      .join(" ");
  }

  async function fetchCategories(): Promise<void> {
    loading.value = true;

    try {
      const items = await getChildCategories({ maxLevel: 2, onlyActive: true, productFilter: getProductFilter() });

      categories.value = orderBySlugs(items, options.slugs).slice(0, options.count);
    } catch (e) {
      Logger.error("useDemoHomeCategories.fetchCategories", e);
    } finally {
      loading.value = false;
    }
  }

  return {
    loading: readonly(loading),
    categories: computed(() => categories.value),
    fetchCategories,
  };
}
