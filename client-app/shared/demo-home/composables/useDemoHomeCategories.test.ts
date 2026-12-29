// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MODULE_XAPI_KEYS } from "@/core/constants/modules";
import { orderBySlugs, useDemoHomeCategories } from "./useDemoHomeCategories";
import type { Category } from "@/core/api/graphql/types";

const getChildCategoriesMock = vi.hoisted(() => vi.fn());
const loggerErrorMock = vi.hoisted(() => vi.fn());
const getSettingValueMock = vi.hoisted(() => vi.fn());

vi.mock("@/core/api/graphql/catalog", () => ({ getChildCategories: getChildCategoriesMock }));
vi.mock("@/core/composables/useThemeContext", () => ({
  useThemeContext: () => ({
    themeContext: { value: { catalogId: "catalog-1", settings: { zero_price_product_enabled: false } } },
  }),
}));
vi.mock("@/core/composables/useCurrency", () => ({
  useCurrency: () => ({ currentCurrency: { value: { code: "USD" } } }),
}));
vi.mock("@/core/composables/useModuleSettings", () => ({
  useModuleSettings: () => ({ getSettingValue: getSettingValueMock }),
}));
vi.mock("@/core/utilities", () => ({
  Logger: { error: loggerErrorMock },
  getFilterExpressionForCategorySubtree: ({ catalogId }: { catalogId: string }) => `subtree:${catalogId}`,
  getFilterExpressionForZeroPrice: (enabled: boolean, currencyCode: string) => (enabled ? "" : `price:${currencyCode}`),
  getFilterExpressionForInStockVariations: () => "in-stock",
}));

function category(slug: string | undefined, id = slug ?? "no-slug"): Category {
  return { id, slug, name: id } as Category;
}

const ids = (categories: readonly Category[]) => categories.map(({ id }) => id);

describe("orderBySlugs", () => {
  it("puts the named slugs first in their order and keeps the catalog's order for the rest", () => {
    const categories = [category("a"), category("b"), category(undefined, "c"), category("d"), category("e")];

    expect(ids(orderBySlugs(categories, ["d", "b", "missing"]))).toEqual(["d", "b", "a", "c", "e"]);
  });

  it("keeps the catalog's order when no slug matches", () => {
    expect(ids(orderBySlugs([category("a"), category("b")], ["x"]))).toEqual(["a", "b"]);
  });
});

describe("useDemoHomeCategories", () => {
  beforeEach(() => {
    getChildCategoriesMock.mockReset();
    loggerErrorMock.mockReset();
    getSettingValueMock.mockReset();
  });

  it("asks for the active top-level categories with their children and keeps the first `count` in slug order", async () => {
    getChildCategoriesMock.mockResolvedValueOnce([category("a"), category("b"), category("c"), category("d")]);
    const { categories, loading, fetchCategories } = useDemoHomeCategories({ slugs: ["c"], count: 3 });

    await fetchCategories();

    expect(getChildCategoriesMock).toHaveBeenCalledWith({
      maxLevel: 2,
      onlyActive: true,
      productFilter: "subtree:catalog-1 price:USD in-stock",
    });
    expect(ids(categories.value)).toEqual(["c", "a", "b"]);
    expect(loading.value).toBe(false);
  });

  it("sends no product filter when the store shows empty categories", async () => {
    getSettingValueMock.mockImplementation((key: string) => key === MODULE_XAPI_KEYS.CATALOG_EMPTY_CATEGORIES_ENABLED);
    getChildCategoriesMock.mockResolvedValueOnce([]);
    const { fetchCategories } = useDemoHomeCategories({ slugs: [], count: 7 });

    await fetchCategories();

    expect(getChildCategoriesMock).toHaveBeenCalledWith({ maxLevel: 2, onlyActive: true, productFilter: undefined });
  });

  it("logs a failed request and stops loading with no categories", async () => {
    const error = new Error("offline");
    getChildCategoriesMock.mockRejectedValueOnce(error);
    const { categories, loading, fetchCategories } = useDemoHomeCategories({ slugs: [], count: 7 });

    await fetchCategories();

    expect(loggerErrorMock).toHaveBeenCalledWith("useDemoHomeCategories.fetchCategories", error);
    expect(categories.value).toEqual([]);
    expect(loading.value).toBe(false);
  });
});
