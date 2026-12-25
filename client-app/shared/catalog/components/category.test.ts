import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp, defineComponent, h, nextTick, shallowRef } from "vue";
import { createMemoryHistory, createRouter, createWebHistory } from "vue-router";
import { useBarcodeSearch } from "@/shared/layout/composables/useBarcodeSearch";
import Category from "./category.vue";
import type { Product } from "@/core/api/graphql/types";
import type { ProductsSearchParamsType } from "@/shared/catalog";
import type { VueWrapper } from "@vue/test-utils";
import type { VNode } from "vue";
import type { Router, RouterHistory } from "vue-router";
import CategorySort from "@/shared/catalog/components/category/category-sort.vue";

type ProductsRequestType = { params: Partial<ProductsSearchParamsType>; page: number | undefined };

const mocks = vi.hoisted(() => ({
  analytics: vi.fn(),
  fetchCategory: vi.fn(),
  hideFiltersSidebar: vi.fn(),
  showFiltersSidebar: vi.fn(),
  updateLocalizedUrl: vi.fn(),
  // The category the page shows.
  category: undefined as { name: string; images?: { url?: string }[] } | undefined,
  paginationMode: "infinite_scroll",
  // What the next products request resolves with.
  response: { items: [] as Product[], totalCount: 0, isSuperseded: false },
  // What the next "load more" request resolves with.
  moreResponse: { items: [] as Product[], totalCount: 0, isSuperseded: false },
  // The next request never settles (a rejection cannot stand in: the page's watcher lets it escape unhandled).
  stallNextRequest: false,
  // The requests of the page mounted last (a page left by an earlier test may still have a debounced one due).
  requests: [] as ProductsRequestType[],
  // What the page asked of its products composable.
  productsOptions: {},
}));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

vi.mock("@/core/globals", () => ({
  globals: { catalogId: "catalog-1", currencyCode: "USD" },
}));

vi.mock("@/core/composables", async () => {
  const { ref } = await import("vue");
  const { useRouteQueryParam } = await import("@/core/composables/useRouteQueryParam");

  return {
    useAnalytics: () => ({ analytics: mocks.analytics }),
    useRouteQueryParam,
    useThemeContext: () => ({ themeContext: ref({ settings: { catalog_pagination_mode: mocks.paginationMode } }) }),
  };
});

vi.mock("@/core/composables/useLanguages", () => ({
  useLanguages: () => ({ updateLocalizedUrl: mocks.updateLocalizedUrl }),
}));

// The fields setting makes a scan an exact lookup (see `scan`).
vi.mock("@/core/composables/useModuleSettings", () => ({
  useModuleSettings: () => ({
    getSettingValue: (name: string) => (name === "Catalog.Search.BarcodeSearchFields" ? '["gtin"]' : undefined),
  }),
}));

vi.mock("@/shared/layout/composables/useSearchBar", () => ({
  useSearchBar: () => ({ clearSearchResults: vi.fn() }),
}));

vi.mock("@/shared/layout/composables/useSearchScore", async () => {
  const { ref } = await import("vue");

  return {
    useSearchScore: () => ({
      isCategoryScope: ref(false),
      prepareScope: vi.fn(() => vi.fn()),
      addScopeItem: vi.fn(),
      removeScopeItemByType: vi.fn(),
      setQueryScope: vi.fn(),
    }),
  };
});

vi.mock("@/shared/ship-to-location/composables", async () => {
  const { ref } = await import("vue");

  return {
    LOCAL_ID_PREFIX: "local-",
    useShipToLocation: () => ({ selectedAddress: ref(undefined) }),
  };
});

vi.mock("@/shared/catalog/composables/useCategorySeo", () => ({
  useCategorySeo: vi.fn(),
}));

vi.mock("@/shared/catalog/composables/useProductSortings", async () => {
  const { ref } = await import("vue");

  return {
    useProductSortings: () => ({ sortList: ref([]), selectedSort: ref("") }),
  };
});

// Mirrors the parts of the real composable the page relies on: the route params are the real ones, load more
// starts from the URL's page and asks for the current page, and a request resolves with the response it applied.
vi.mock("@/shared/catalog/composables", async () => {
  const { computed, ref } = await import("vue");
  const { useRouteQueryParam } = await import("@/core/composables/useRouteQueryParam");
  const { toFirstString } = await import("@/core/utilities/common");

  return {
    useCategory: () => ({ loading: ref(false), category: ref(mocks.category), fetchCategory: mocks.fetchCategory }),
    useProducts: (options: { catalogPaginationMode?: string }) => {
      mocks.productsOptions = options;

      const isLoadMore = options.catalogPaginationMode === "load_more";
      const pageQueryParam = useRouteQueryParam<string>("page", { defaultValue: "" });
      const products = ref<Product[]>([]);
      const totalProductsCount = ref(0);
      const currentPage = ref(isLoadMore && pageQueryParam.value ? Number(pageQueryParam.value) : 1);
      const pageHistory = ref<number[]>([]);
      const productsFilters = ref({
        facets: [],
        filters: [],
        inStock: true,
        branches: ["branch-1"],
        purchasedBefore: true,
      });
      const searchQueryParam = useRouteQueryParam<string>("q", { defaultValue: "" });
      const rawBarcodeQueryParam = useRouteQueryParam<string>("barcode", { defaultValue: "" });
      const barcodeQueryParam = computed(() => toFirstString(rawBarcodeQueryParam.value));
      const requests: ProductsRequestType[] = [];
      const fetchingProducts = ref(false);

      mocks.requests = requests;

      return {
        facetsQueryParam: useRouteQueryParam<string>("facets", { defaultValue: "" }),
        searchQueryParam,
        sortQueryParam: useRouteQueryParam<string>("sort", { defaultValue: "" }),
        preserveUserQueryQueryParam: useRouteQueryParam<string>("preserveUserQuery", { defaultValue: "" }),
        barcodeQueryParam,
        isBarcodeLookup: computed(() => !!barcodeQueryParam.value),
        fetchingMoreProducts: ref(false),
        fetchingProducts,
        fetchingFacets: ref(false),
        hasSelectedFacets: ref(false),
        hasSelectedFilters: computed(() => productsFilters.value.filters.length > 0),
        isFiltersSidebarVisible: ref(false),
        localStorageBranches: ref(["branch-1"]),
        localStorageInStock: ref(true),
        localStoragePurchasedBefore: ref(true),
        pagesCount: ref(5),
        pageHistory,
        products,
        productsFilters,
        sortings: ref([]),
        totalProductsCount,
        currentPage,

        fetchProducts: vi.fn((params: Partial<ProductsSearchParamsType>) => {
          const page = isLoadMore && params.page === undefined ? currentPage.value : params.page;

          requests.push({ params, page });
          fetchingProducts.value = true;

          if (mocks.stallNextRequest) {
            mocks.stallNextRequest = false;

            return new Promise<never>(() => undefined);
          }

          const { items, totalCount, isSuperseded } = mocks.response;

          // An older request answers its caller and leaves the page to the newer one.
          if (isSuperseded) {
            return Promise.resolve({ items, totalCount, isSuperseded });
          }

          products.value = items;
          totalProductsCount.value = totalCount;
          fetchingProducts.value = false;

          if (!pageHistory.value.includes(page ?? 1)) {
            pageHistory.value.push(page ?? 1);
          }

          return Promise.resolve({ items, totalCount, isSuperseded });
        }),
        fetchMoreProducts: vi.fn(() => {
          const { items, totalCount, isSuperseded } = mocks.moreResponse;

          if (isSuperseded) {
            return Promise.resolve({ items, totalCount, isSuperseded });
          }

          products.value = products.value.concat(items);
          totalProductsCount.value = totalCount;

          return Promise.resolve({ items, totalCount, isSuperseded });
        }),
        applyFilters: vi.fn(),
        applyFiltersOnly: vi.fn(),
        hideFiltersSidebar: mocks.hideFiltersSidebar,
        openBranchesModal: vi.fn(),
        resetFacetFilters: vi.fn(),
        resetFacetAndControlsFilters: vi.fn(() => Promise.resolve()),
        resetSearchKeyword: () => {
          searchQueryParam.value = "";
        },
        showFiltersSidebar: mocks.showFiltersSidebar,
        updateCurrentPage: (page: number) => {
          currentPage.value = page;
        },
        resetCurrentPage: () => {
          currentPage.value = 1;

          if (isLoadMore) {
            pageHistory.value = [1];
          }

          return Promise.resolve();
        },
      };
    },
  };
});

function stubComponent(name: string, testId: string) {
  return {
    default: defineComponent({
      name,

      setup() {
        return () => h("div", { "data-testid": testId });
      },
    }),
  };
}

vi.mock("@/shared/catalog/components/category-selector.vue", () => stubComponent("CategorySelector", "selector"));
vi.mock("@/shared/catalog/components/products-filters.vue", () => stubComponent("ProductsFilters", "sidebar-filters"));
vi.mock("@/shared/catalog/components/view-mode.vue", () => stubComponent("ViewMode", "view-mode"));
vi.mock("@/shared/catalog/components/category/category-controls.vue", () =>
  stubComponent("CategoryControls", "category-controls"),
);
vi.mock("@/shared/catalog/components/category/category-horizontal-filters.vue", () =>
  stubComponent("CategoryHorizontalFilters", "horizontal-filters"),
);
vi.mock("@/shared/catalog/components/category/filters-popup-sidebar.vue", () =>
  stubComponent("FiltersPopupSidebar", "popup-filters"),
);

vi.mock("@/shared/catalog/components/active-filter-chips.vue", () => ({
  default: defineComponent({
    name: "ActiveFilterChips",

    setup(_props, { slots }) {
      return () => h("div", { "data-testid": "filter-chips" }, slots.actions?.());
    },
  }),
}));

vi.mock("@/shared/catalog/components/category/category-products.vue", () => ({
  default: defineComponent({
    name: "CategoryProducts",
    props: ["pageNumber", "pageHistory", "savedViewMode"],
    emits: { resetFilterKeyword: () => true },

    setup(props, { emit }) {
      return () =>
        h("button", {
          "data-testid": "category-products",
          "data-view-mode": props.savedViewMode,
          "data-page-number": props.pageNumber,
          "data-page-history": JSON.stringify(props.pageHistory),
          onClick: () => emit("resetFilterKeyword"),
        });
    },
  }),
}));

const SlotStub = defineComponent({
  setup(_props, { slots }) {
    return () => h("div", slots.default?.());
  },
});

const VcLayoutStub = defineComponent({
  name: "VcLayout",

  setup(_props, { slots }) {
    return () => h("div", [slots.sidebar?.(), slots.default?.()]);
  },
});

const VcButtonStub = defineComponent({
  name: "VcButton",
  inheritAttrs: false,

  setup(_props, { attrs, slots }) {
    return () =>
      h(
        "button",
        { class: attrs.class, "data-test-id": attrs["data-test-id"], onClick: attrs.onClick },
        slots.default?.(),
      );
  },
});

const I18nTStub = defineComponent({
  name: "I18nT",

  setup(_props, { slots }) {
    return () => h("span", [slots.barcode?.(), slots.keyword?.()]);
  },
});

const PRODUCT = { id: "product-1", code: "150701", slug: "hat-150701", name: "Hat" } as Product;
const OTHER_PRODUCT = { id: "product-2", code: "150701-B", slug: "cap-150701", name: "Cap" } as Product;

let router: Router;
let wrapper: VueWrapper | undefined;

// The memory history keeps no `back` entry, i.e. every page is a direct landing.
function createTestRouter(history: RouterHistory = createMemoryHistory()) {
  const page = defineComponent({ setup: () => () => null });

  return createRouter({
    history,
    routes: [
      { path: "/search", name: "Search", component: page },
      { path: "/catalog", name: "Catalog", component: page },
      { path: "/:slug(.*)", name: "Product", component: page },
    ],
  });
}

async function mountAt(url: string, props: Record<string, unknown> = {}, slots: Record<string, () => VNode> = {}) {
  await router.push(url);
  await router.isReady();

  wrapper = mount(Category, {
    props,
    slots,
    global: {
      plugins: [router],
      mocks: { $t: (key: string) => key, $n: String },
      components: { "i18n-t": I18nTStub },
      stubs: {
        VcLayout: VcLayoutStub,
        VcTypography: SlotStub,
        VcButton: VcButtonStub,
        VcChip: SlotStub,
        VcSelect: true,
        VcLabel: true,
        VcIcon: true,
        VcImage: true,
      },
    },
  });

  await waitForRequests(1);

  return wrapper;
}

async function waitForRequests(count: number) {
  await vi.waitFor(() => expect(mocks.requests.length).toBeGreaterThanOrEqual(count));
  await flushPromises();
}

function lastRequest(): ProductsRequestType {
  return mocks.requests[mocks.requests.length - 1];
}

// What the search bars do on a scan.
async function scan(code: string) {
  const app = createApp({ setup: () => () => null }).use(router);

  app.runWithContext(() => {
    const { onBarcodeScanned } = useBarcodeSearch({
      searchPhrase: shallowRef(""),
      searchDropdownRef: shallowRef(null),
      hideSearchResults: () => undefined,
    });

    onBarcodeScanned(code);
  });

  await flushPromises();
}

function searchEvents(): unknown[][] {
  return mocks.analytics.mock.calls.filter(([event]) => event === "search");
}

function reportedEvents(): unknown[] {
  return mocks.analytics.mock.calls.map(([event]) => event as unknown);
}

// The page is mounted outside a RouterView, so a real navigation away would leave it mounted and refetching.
function stubLeavingThePage() {
  return vi.spyOn(router, "replace").mockResolvedValue(undefined);
}

function exists(selector: string): boolean {
  return wrapper!.find(selector).exists();
}

beforeAll(() => {
  // jsdom has no layout, so the page's scroll-to-results has nothing to call.
  Element.prototype.scrollIntoView = vi.fn();
});

beforeEach(() => {
  router = createTestRouter();
  mocks.analytics.mockClear();
  mocks.fetchCategory.mockReset();
  mocks.hideFiltersSidebar.mockReset();
  mocks.showFiltersSidebar.mockReset();
  mocks.category = undefined;
  mocks.updateLocalizedUrl.mockReset();
  mocks.paginationMode = "infinite_scroll";
  mocks.response = { items: [PRODUCT, OTHER_PRODUCT], totalCount: 2, isSuperseded: false };
  mocks.moreResponse = { items: [], totalCount: 0, isSuperseded: false };
  mocks.stallNextRequest = false;
  mocks.requests = [];
  mocks.productsOptions = {};
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

describe("category page in a barcode lookup", () => {
  describe("single hit", () => {
    it("opens the product page when the code matched exactly one product", async () => {
      mocks.response = { items: [PRODUCT], totalCount: 1, isSuperseded: false };
      const replace = stubLeavingThePage();

      await mountAt("/search?barcode=150701");

      expect(replace).toHaveBeenCalledOnce();
      expect(replace).toHaveBeenCalledWith("/hat-150701");
    });

    it("stays on the list when the code matched several products", async () => {
      const replace = vi.spyOn(router, "replace");

      await mountAt("/search?barcode=150701");

      expect(replace).not.toHaveBeenCalled();
      expect(router.currentRoute.value.fullPath).toBe("/search?barcode=150701");
    });
  });

  describe("request", () => {
    // Control: outside a lookup the same URL and preferences do reach the filter.
    it("sends the facets and the in-stock, purchased-before and branch preferences in a normal search", async () => {
      await mountAt("/search?q=hat&facets=color:red");

      const { filter } = lastRequest().params;

      expect(filter).toContain("color:red");
      expect(filter).toContain("branch-1");
    });

    it("sends only the barcode term, whatever facets and preferences are set", async () => {
      await mountAt("/search?barcode=150701&facets=color:red");

      expect(lastRequest().params.filter).toBe('barcode:"150701"');
    });

    it("sends no keyword, so `q` can neither narrow nor empty the lookup", async () => {
      await mountAt("/search?barcode=150701&q=hat");

      expect(lastRequest().params.keyword).toBe("");
      expect(lastRequest().params.filter).toBe('barcode:"150701"');
    });

    it("sends the keyword in a normal search", async () => {
      await mountAt("/search?q=hat");

      expect(lastRequest().params.keyword).toBe("hat");
    });

    // A repeated param reaches the page as an array, which the filter escaping cannot take.
    it("looks up the first code when the param is repeated", async () => {
      await mountAt("/search?barcode=150701&barcode=150702");

      expect(lastRequest().params.filter).toBe('barcode:"150701"');
    });
  });

  describe("controls", () => {
    // Control: the same state (in-stock, purchased-before and a branch are on) shows every filter control.
    it("shows the facet sidebar, the preference controls and the filter chips in a normal search", async () => {
      await mountAt("/search?q=hat");

      expect(exists('[data-testid="sidebar-filters"]')).toBe(true);
      expect(exists('[data-testid="category-controls"]')).toBe(true);
      expect(exists('[data-testid="filter-chips"]')).toBe(true);
      expect(wrapper!.text()).toContain("common.buttons.reset_filters");
    });

    it("hides the facet sidebar, the preference controls, the filter chips and Reset filters", async () => {
      await mountAt("/search?barcode=150701");

      expect(exists('[data-testid="sidebar-filters"]')).toBe(false);
      expect(exists('[data-testid="category-controls"]')).toBe(false);
      expect(exists('[data-testid="filter-chips"]')).toBe(false);
      expect(exists(".category__facets-button")).toBe(false);
      expect(wrapper!.text()).not.toContain("common.buttons.reset_filters");
    });

    it("keeps sorting and the view mode switch", async () => {
      await mountAt("/search?barcode=150701");

      expect(exists(".category__sort")).toBe(true);
      expect(exists('[data-testid="view-mode"]')).toBe(true);
    });

    // The horizontal filter bar carries the sorting in that layout, so the plain select stands in for it.
    it("replaces the horizontal filter bar with the plain sort select", async () => {
      await mountAt("/search?barcode=150701", { filtersOrientation: "horizontal" });

      expect(exists('[data-testid="horizontal-filters"]')).toBe(false);
      expect(exists('[data-testid="popup-filters"]')).toBe(false);
      expect(exists(".category__sort")).toBe(true);
    });
  });

  describe("paging", () => {
    // Load more keeps the page it reached, and a new scan's URL carries no page.
    it("starts a second scan from the first page in load-more mode", async () => {
      mocks.paginationMode = "load_more";

      await mountAt("/search?barcode=150701&page=3");

      expect(lastRequest().page).toBe(3);

      await router.push("/search?barcode=150702");
      await waitForRequests(2);

      expect(lastRequest()).toEqual({ params: expect.objectContaining({ filter: 'barcode:"150702"' }), page: 1 });

      const products = wrapper!.get('[data-testid="category-products"]');

      expect(products.attributes("data-page-number")).toBe("1");
      expect(products.attributes("data-page-history")).toBe("[1]");
    });
  });

  describe("reset", () => {
    function resetSearch() {
      return wrapper!.get('[data-testid="category-products"]').trigger("click");
    }

    // A direct landing has no previous route to return to, so clearing the params is all Reset does.
    it("clears both the barcode and `q`", async () => {
      await mountAt("/search?barcode=150701&q=hat");

      await resetSearch();
      await flushPromises();

      expect(router.currentRoute.value.fullPath).toBe("/search");
    });

    // The page counts a lookup as a search term, so Reset leaves the search results as it does for `q`.
    it("returns to the catalog after a lookup", async () => {
      router = createTestRouter(createWebHistory());

      await router.push("/catalog");
      await mountAt("/search?barcode=150701");

      await resetSearch();
      await flushPromises();

      expect(router.currentRoute.value.name).toBe("Catalog");
      expect(router.currentRoute.value.query).toEqual({});
    });
  });

  // The owed report is module state, so each test scans a code of its own.
  describe("analytics", () => {
    beforeEach(async () => {
      await router.push("/catalog");
    });

    it("reports the scan's search event with what the lookup found", async () => {
      await scan("4001");
      await mountAt("/search?barcode=4001");

      expect(searchEvents()).toEqual([["search", "4001", [PRODUCT, OTHER_PRODUCT], 2]]);
    });

    // A link, reload or back navigation to the results is not a new search.
    it("reports no search event when no scan is owed one", async () => {
      await mountAt("/search?barcode=4002");

      expect(searchEvents()).toEqual([]);
    });

    // A re-scan of the code on screen does not navigate, so nothing is fetched for it.
    it("reports nothing for a re-scan of the code on screen, then or on a later request", async () => {
      await scan("4003");
      await mountAt("/search?barcode=4003");
      await scan("4003");
      await router.push("/search?barcode=4003&sort=price");
      await waitForRequests(2);

      expect(searchEvents()).toEqual([["search", "4003", [PRODUCT, OTHER_PRODUCT], 2]]);
    });

    it("reports no late search event after the lookup's own request failed to deliver", async () => {
      await scan("4004");
      mocks.stallNextRequest = true;
      await mountAt("/search?barcode=4004");
      await router.push("/search?barcode=4004&sort=price");
      await waitForRequests(2);

      expect(searchEvents()).toEqual([]);
    });

    it("reports the viewed results under the scanned code", async () => {
      await mountAt("/search?barcode=4005&q=hat");

      expect(mocks.analytics).toHaveBeenCalledWith("viewSearchResults", "4005", {
        visible_items: [{ code: "150701" }, { code: "150701-B" }],
        results_count: 2,
        results_page: 1,
      });
    });

    // The term and the count on the page are the newer request's, which reports them itself.
    it("reports no results for a request a newer one took over from", async () => {
      mocks.response = { items: [PRODUCT], totalCount: 7, isSuperseded: true };
      await mountAt("/search?q=hat");

      expect(reportedEvents()).toEqual([]);

      mocks.response = { items: [PRODUCT], totalCount: 7, isSuperseded: false };
      await router.push("/search?q=hats");
      await waitForRequests(2);

      expect(mocks.analytics).toHaveBeenCalledWith(
        "viewSearchResults",
        "hats",
        expect.objectContaining({ results_count: 7 }),
      );
    });

    // The list is never seen, but the search happened and found one product.
    it("reports the search but not the list when a single hit opens the product", async () => {
      mocks.response = { items: [PRODUCT], totalCount: 1, isSuperseded: false };
      await scan("4006");
      const replace = stubLeavingThePage();

      await mountAt("/search?barcode=4006");

      expect(replace).toHaveBeenCalledWith("/hat-150701");
      expect(searchEvents()).toEqual([["search", "4006", [PRODUCT], 1]]);
      expect(reportedEvents()).not.toContain("viewSearchResults");
      expect(reportedEvents()).not.toContain("viewItemList");
    });
  });
});

describe("category page with infinite scroll", () => {
  const THIRD_PRODUCT = { id: "product-3", code: "150702", slug: "scarf-150702", name: "Scarf" } as Product;

  function viewItemListCalls(): unknown[][] {
    return mocks.analytics.mock.calls.filter(([event]) => event === "viewItemList");
  }

  it("reports only the products a loaded page added in its view_item_list", async () => {
    mocks.moreResponse = { items: [THIRD_PRODUCT], totalCount: 3, isSuperseded: false };

    await mountAt("/catalog");

    wrapper!.findComponent({ name: "CategoryProducts" }).vm.$emit("changePage", 2);
    await flushPromises();

    const calls = viewItemListCalls();

    expect(calls).toHaveLength(2);
    expect(calls[0][1]).toEqual([PRODUCT, OTHER_PRODUCT]);
    expect(calls[1][1]).toEqual([THIRD_PRODUCT]);
    expect(calls[1][2]).toEqual(expect.objectContaining({ item_list_id: "category_undefined_page_2" }));
  });

  it("reports nothing of a loaded page that a newer list took over from", async () => {
    mocks.moreResponse = { items: [THIRD_PRODUCT], totalCount: 3, isSuperseded: true };

    await mountAt("/search?q=hat");
    mocks.analytics.mockClear();
    wrapper!.findComponent({ name: "CategoryProducts" }).vm.$emit("changePage", 2);
    await flushPromises();

    expect(mocks.analytics).not.toHaveBeenCalled();
  });

  // The kept cards and page count answer the old query: a page of the new one would be added to them.
  it("loads no other page while a new query is still on its way", async () => {
    mocks.moreResponse = { items: [THIRD_PRODUCT], totalCount: 3, isSuperseded: false };

    await mountAt("/catalog");
    mocks.stallNextRequest = true;
    await router.push("/catalog?sort=price");
    await waitForRequests(2);
    mocks.analytics.mockClear();

    wrapper!.findComponent({ name: "CategoryProducts" }).vm.$emit("changePage", 2);
    await flushPromises();

    expect(wrapper!.get('[data-testid="category-products"]').attributes("data-page-number")).toBe("1");
    expect(viewItemListCalls()).toEqual([]);
  });

  it("reports a selected product with the page list and the position it was reported at", async () => {
    mocks.moreResponse = { items: [THIRD_PRODUCT], totalCount: 3, isSuperseded: false };

    await mountAt("/catalog");

    const products = wrapper!.findComponent({ name: "CategoryProducts" });
    products.vm.$emit("changePage", 2);
    await flushPromises();
    mocks.analytics.mockClear();

    products.vm.$emit("selectProduct", OTHER_PRODUCT);
    products.vm.$emit("selectProduct", THIRD_PRODUCT);

    expect(mocks.analytics.mock.calls).toEqual([
      ["selectItem", OTHER_PRODUCT, expect.objectContaining({ item_list_id: "category_undefined_page_1", index: 1 })],
      ["selectItem", THIRD_PRODUCT, expect.objectContaining({ item_list_id: "category_undefined_page_2", index: 0 })],
    ]);
  });
});

describe("category page size", () => {
  it("keeps the cards it replaces until the new ones arrive", async () => {
    await mountAt("/catalog");

    expect(mocks.productsOptions).toEqual(expect.objectContaining({ preserveProductsWhileFetching: true }));
  });

  it("asks for pages of whole rows of every column count the grid shows, whatever the width", async () => {
    await mountAt("/catalog");

    expect(lastRequest().params.itemsPerPage).toBe(24);
  });

  it("asks for the fixed count it is given", async () => {
    await mountAt("/catalog", { fixedProductsCount: 8 });

    expect(lastRequest().params.itemsPerPage).toBe(8);
  });
});

describe("category page view mode", () => {
  afterEach(() => {
    localStorage.removeItem("viewMode");
  });

  it("shows the products in the view mode it is given from the first render", async () => {
    localStorage.setItem("viewMode", "grid");

    await mountAt("/catalog", { viewMode: "list" });

    expect(wrapper!.get('[data-testid="category-products"]').attributes("data-view-mode")).toBe("list");
  });

  it("leaves the customer's saved view mode alone when the view is pinned", async () => {
    localStorage.setItem("viewMode", "grid");

    await mountAt("/catalog", { viewMode: "list" });

    expect(localStorage.getItem("viewMode")).toBe("grid");
  });

  it("shows the customer's saved view mode when the view is not pinned", async () => {
    localStorage.setItem("viewMode", "list");

    await mountAt("/catalog");

    expect(wrapper!.get('[data-testid="category-products"]').attributes("data-view-mode")).toBe("list");
  });

  it("leaves the toolbar's right side out when the controls, the sorting and the sidebar are hidden", async () => {
    await mountAt("/catalog", { hideControls: true, hideSorting: true, hideSidebar: true, viewMode: "list" });

    expect(wrapper!.find(".category__filters-right").exists()).toBe(false);
    expect(wrapper!.find(".category__filters").element.children.length).toBe(0);
  });

  it("keeps the controls wrapper and the switches when only the sorting is hidden", async () => {
    await mountAt("/catalog", { hideSorting: true });

    expect(wrapper!.find(".category__filters-right").exists()).toBe(true);
    expect(wrapper!.find(".category__controls").exists()).toBe(true);
    expect(wrapper!.find(".category__sort").exists()).toBe(false);
  });
});

describe("category page below lg", () => {
  type ChangeListenerType = (event: { matches: boolean }) => void;

  let screenWidth = 0;
  let mediaQueries: { media: string; matches: boolean; listeners: ChangeListenerType[] }[] = [];

  function matchesScreen(media: string): boolean {
    const minWidth = /min-width:\s*([\d.]+)px/.exec(media);
    const maxWidth = /max-width:\s*([\d.]+)px/.exec(media);

    return (!minWidth || screenWidth >= Number(minWidth[1])) && (!maxWidth || screenWidth <= Number(maxWidth[1]));
  }

  // Resizes the screen: every query the page asked for gets the change event a real resize fires.
  async function resizeScreen(width: number) {
    screenWidth = width;

    for (const mediaQuery of mediaQueries) {
      mediaQuery.matches = matchesScreen(mediaQuery.media);
      mediaQuery.listeners.forEach((listener) => listener({ matches: mediaQuery.matches }));
    }

    await nextTick();
  }

  beforeEach(() => {
    mediaQueries = [];
    vi.stubGlobal(
      "matchMedia",
      vi.fn((media: string) => {
        const listeners: ChangeListenerType[] = [];
        const mediaQuery = {
          media,
          matches: matchesScreen(media),
          listeners,
          addEventListener: (_type: string, listener: ChangeListenerType) => listeners.push(listener),
          removeEventListener: vi.fn(),
        };

        mediaQueries.push(mediaQuery);

        return mediaQuery;
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("moves the filters into the popup sidebar between md and lg, opened by the bar's filters button", async () => {
    await resizeScreen(900);
    await mountAt("/catalog");

    expect(exists('[data-testid="popup-filters"]')).toBe(true);
    expect(exists('[data-testid="sidebar-filters"]')).toBe(false);

    await wrapper!.get('[data-test-id="category-filters-button"]').trigger("click");

    expect(mocks.showFiltersSidebar).toHaveBeenCalledTimes(1);
  });

  // The popup sidebar carries the in-stock, purchased-before and branch switches below lg.
  it("leaves the bar's switches to the popup sidebar between md and lg, and keeps the sorting", async () => {
    await resizeScreen(900);
    await mountAt("/catalog");

    expect(exists('[data-testid="category-controls"]')).toBe(false);
    expect(wrapper!.findComponent(CategorySort).exists()).toBe(true);
  });

  // With no popup sidebar to carry them, the bar keeps the switches from md; below md they stay hidden.
  it("keeps the bar's switches from md when the page hides the sidebar", async () => {
    await resizeScreen(900);
    await mountAt("/catalog", { hideSidebar: true });

    expect(exists('[data-testid="popup-filters"]')).toBe(false);
    expect(exists('[data-testid="category-controls"]')).toBe(true);

    await resizeScreen(600);

    expect(exists('[data-testid="category-controls"]')).toBe(false);
  });

  it("moves the horizontal layout's filters into the popup sidebar between md and lg", async () => {
    await resizeScreen(900);
    await mountAt("/catalog", { filtersOrientation: "horizontal" });

    expect(exists('[data-testid="horizontal-filters"]')).toBe(false);
    expect(exists('[data-testid="popup-filters"]')).toBe(true);
    expect(wrapper!.findComponent(CategorySort).exists()).toBe(true);
  });

  // Control for the three above: the same pages from lg.
  it("keeps the sidebar and the bar's switches from lg", async () => {
    await resizeScreen(1024);
    await mountAt("/catalog");

    expect(exists('[data-testid="sidebar-filters"]')).toBe(true);
    expect(exists('[data-testid="category-controls"]')).toBe(true);
    expect(exists('[data-testid="popup-filters"]')).toBe(false);
  });

  it("keeps the horizontal filter bar from lg", async () => {
    await resizeScreen(1024);
    await mountAt("/catalog", { filtersOrientation: "horizontal" });

    expect(exists('[data-testid="horizontal-filters"]')).toBe(true);
  });

  it("closes the popup sidebar when the screen grows to lg", async () => {
    await resizeScreen(900);
    await mountAt("/catalog");

    await resizeScreen(1024);

    expect(mocks.hideFiltersSidebar).toHaveBeenCalledTimes(1);
  });

  // jsdom has no IntersectionObserver, so the bar's anchor reads as scrolled out of view.
  it("pins the bar below md only", async () => {
    await resizeScreen(900);
    await mountAt("/catalog");

    expect(wrapper!.get('[data-test-id="category-toolbar"]').classes()).not.toContain("category__filters--sticky");

    await resizeScreen(600);

    expect(wrapper!.get('[data-test-id="category-toolbar"]').classes()).toContain("category__filters--sticky");
  });
});

describe("category page heading", () => {
  it("leaves the heading out with no crumbs and nothing to title the page", async () => {
    await mountAt("/catalog");

    expect(exists(".category__heading")).toBe(false);
  });

  it.each([
    ["a title", "/catalog", { title: "Hats" }],
    ["a search keyword", "/search?q=hat", {}],
    ["a scanned code", "/search?barcode=150701", {}],
  ])("shows the heading for %s", async (_source, url, props) => {
    await mountAt(url, props);

    expect(exists(".category__heading")).toBe(true);
  });

  it("shows the heading with the crumbs alone", async () => {
    await mountAt("/catalog", {}, { breadcrumbs: () => h("nav", { "data-testid": "crumbs" }) });

    expect(exists(".category__heading")).toBe(true);
    expect(exists('.category__breadcrumbs [data-testid="crumbs"]')).toBe(true);
  });

  // The category request answers, so the page is not a 404.
  async function mountCategory(category: NonNullable<typeof mocks.category>) {
    mocks.category = category;
    mocks.fetchCategory.mockResolvedValue({ category: { slug: "hats" } });

    await mountAt("/catalog", { categoryId: "hats" });
  }

  it("shows the category's picture beside the heading, as decoration", async () => {
    await mountCategory({
      name: "Hats",
      images: [{ url: "https://cdn.test/hats.png" }, { url: "https://cdn.test/2.png" }],
    });

    const intro = wrapper!.get('[data-test-id="category-intro"]');
    const picture = intro.findComponent({ name: "VcImage" });

    expect(intro.classes()).toContain("category__intro--pictured");
    expect(picture.attributes("src")).toBe("https://cdn.test/hats.png");
    expect(picture.attributes("alt")).toBe("");
  });

  it.each([
    ["no images", []],
    ["an image without a URL", [{}]],
  ])("leaves the picture out for a category with %s", async (_case, images) => {
    await mountCategory({ name: "Hats", images });

    expect(wrapper!.get('[data-test-id="category-intro"]').classes()).not.toContain("category__intro--pictured");
    expect(wrapper!.findComponent({ name: "VcImage" }).exists()).toBe(false);
  });
});

describe("category page URL", () => {
  type CategoryAnswerType = { category: { slug: string } };

  // Holds the category request open until the test answers it.
  function holdCategoryRequest() {
    let resolveRequest: ((value: CategoryAnswerType) => void) | undefined;

    mocks.fetchCategory.mockReturnValueOnce(
      new Promise<CategoryAnswerType>((resolve) => {
        resolveRequest = resolve;
      }),
    );

    return (slug: string) => resolveRequest?.({ category: { slug } });
  }

  // Control: the URL follows the category once its data arrives.
  it("moves the URL to the category's slug when the category arrives", async () => {
    const answer = holdCategoryRequest();

    await mountAt("/laser-printers", { categoryId: "laser-printers" });
    answer("printers/laser-printers");
    await flushPromises();

    expect(mocks.updateLocalizedUrl.mock.calls).toEqual([["printers/laser-printers"]]);
  });

  it("leaves the URL alone when the page is left before its category arrives", async () => {
    const answer = holdCategoryRequest();

    await mountAt("/laser-printers", { categoryId: "laser-printers" });
    wrapper!.unmount();
    wrapper = undefined;
    answer("printers/laser-printers");
    await flushPromises();

    expect(mocks.updateLocalizedUrl).not.toHaveBeenCalled();
  });

  it("keeps the URL of the newer category when the previous one arrives late", async () => {
    const answerFirst = holdCategoryRequest();
    const answerSecond = holdCategoryRequest();

    await mountAt("/laser-printers", { categoryId: "laser-printers" });
    await wrapper!.setProps({ categoryId: "inkjet-printers" });
    await waitForRequests(2);
    answerSecond("printers/inkjet-printers");
    await flushPromises();
    answerFirst("printers/laser-printers");
    await flushPromises();

    expect(mocks.updateLocalizedUrl.mock.calls).toEqual([["printers/inkjet-printers"]]);
  });
});

describe("search results list in analytics", () => {
  function viewItemListProperties(): Record<string, unknown> | undefined {
    return mocks.analytics.mock.calls.find(([event]) => event === "viewItemList")?.[2] as
      Record<string, unknown> | undefined;
  }

  it("reports a search list, not a category named undefined, for a keyword search", async () => {
    await mountAt("/search?q=tablet");

    const properties = viewItemListProperties();

    expect(properties).toEqual(
      expect.objectContaining({
        item_list_id: "search_results_page_1",
        item_list_name: "Search results (page 1)",
        related_type: "search",
      }),
    );
    expect(JSON.stringify(properties)).not.toContain("undefined");
  });

  it.each([
    ["a barcode lookup", "/search?barcode=4101"],
    ["the search page without a search term", "/search"],
    ["a keyword search outside the search page while no category is loaded", "/catalog?q=tablet"],
  ])("reports a search list for %s", async (_case, url) => {
    await mountAt(url);

    expect(viewItemListProperties()).toEqual(
      expect.objectContaining({ item_list_id: "search_results_page_1", item_list_name: "Search results (page 1)" }),
    );
  });
});
