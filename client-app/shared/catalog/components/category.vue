<template>
  <div ref="categoryComponentAnchor" class="category">
    <Error404 v-if="isCategoryNotFound" />

    <template v-else>
      <!-- Popup sidebar below lg and for the horizontal desktop view -->
      <FiltersPopupSidebar
        v-if="!hideSidebar && !isBarcodeLookup && (isMobileLg || isHorizontalFilters)"
        :is-exist-selected-facets="hasSelectedFacets"
        :popup-sidebar-filters="filtersToShow"
        :facets-loading="fetchingFacets"
        :is-mobile="isMobileLg"
        :is-visible="isFiltersSidebarVisible"
        :loading="fetchingProducts"
        :hide-controls="hideControls"
        @hide-popup-sidebar="hideFiltersSidebar"
        @reset-facet-filters="resetFacetFilters"
        @apply-filters="applyFilters"
      />

      <VcLayout sticky class="category__layout">
        <template v-if="isSidebarVisible" #sidebar>
          <CategorySelector
            v-if="categoryId || isRoot"
            :category="currentCategory"
            :loading="!currentCategory && loadingCategory"
            class="category__selector"
            :category-facets="categoryFacets"
          />

          <ProductsFilters
            :filters="filtersToShow"
            :loading="fetchingProducts"
            class="category__product-filters"
            @change:filters="applyFiltersOnly($event)"
          />
        </template>

        <!-- Shown only with crumbs or a title from one of the H1's sources below. -->
        <div
          v-if="
            $slots.breadcrumbs ||
            title ||
            currentCategory ||
            loadingCategory ||
            barcodeQueryParam ||
            searchParams.keyword
          "
          class="category__intro"
          :class="{ 'category__intro--pictured': categoryImageUrl }"
          data-test-id="category-intro"
        >
          <div class="category__heading">
            <div v-if="$slots.breadcrumbs" class="category__breadcrumbs">
              <slot name="breadcrumbs" />
            </div>

            <VcTypography tag="h1" class="category__title">
              <!-- The scanned code filters instead of being a keyword, so the heading is the only place it shows. -->
              <i18n-t
                v-if="!categoryId && !isRoot && barcodeQueryParam"
                :keypath="emptyViewSearchOnly ? 'pages.search.header_barcode_empty' : 'pages.search.header_barcode'"
                tag="span"
              >
                <template #barcode>
                  <strong>{{ barcodeQueryParam }}</strong>
                </template>
              </i18n-t>

              <i18n-t
                v-else-if="!categoryId && !isRoot && searchParams.keyword"
                :keypath="emptyViewSearchOnly ? 'pages.search.header_empty' : 'pages.search.header'"
                tag="span"
              >
                <template #keyword>
                  <strong>{{ searchParams.keyword }}</strong>
                </template>
              </i18n-t>

              <!-- Skeleton -->
              <span v-else-if="!currentCategory && loadingCategory" class="category__title-skeleton"> &nbsp; </span>

              <span v-else-if="title">
                {{ title }}
              </span>

              <span v-else-if="currentCategory && searchQueryParam">
                {{
                  $t("pages.catalog.search_in_category", { keyword: searchQueryParam, category: currentCategory.name })
                }}
              </span>

              <span v-else>
                {{ currentCategory?.name }}
              </span>

              <sup v-if="showProductsCount" class="category__products-count">
                <b class="category__products-total" data-test-id="products-count-label">
                  {{ $n(totalProductsCount, "decimal") }}
                </b>

                <template v-if="currentCategory && searchQueryParam">
                  {{ $t("pages.catalog.products_found_message_search", totalProductsCount) }}
                </template>

                <template v-else>
                  {{ $t("pages.catalog.products_found_message", totalProductsCount) }}
                </template>
              </sup>
            </VcTypography>
          </div>

          <div v-if="categoryImageUrl" class="category__picture">
            <VcImage :src="categoryImageUrl" alt="" class="category__image" lazy />
          </div>
        </div>

        <div class="category__listing">
          <div ref="stickyMobileHeaderAnchor" class="category__header-anchor"></div>

          <!-- A barcode lookup applies no facets or in-stock/purchased-before/branch preferences, so it hides them -->
          <template v-if="!hideAllControls">
            <div
              class="category__filters"
              :class="{ 'category__filters--sticky': stickyMobileHeaderIsVisible }"
              data-test-id="category-toolbar"
            >
              <!-- Popup sidebar filters toggler -->
              <VcButton
                v-if="!hideSidebar && !isBarcodeLookup"
                class="category__facets-button"
                data-test-id="category-filters-button"
                icon="filter"
                size="sm"
                :aria-label="$t('common.accessibility.open_filters')"
                @click="showFiltersSidebar"
              />

              <!-- View options - horizontal view -->
              <ViewMode
                v-if="!hideViewModeSelector"
                v-model:mode="savedViewMode"
                class="category__view-mode"
                data-test-id="view-switcher"
              />

              <div v-if="shouldShowControls || shouldShowSorting" class="category__filters-right">
                <!-- In stock and branches -->
                <CategoryControls
                  v-if="shouldShowControls"
                  v-model="localStorageInStock"
                  v-model:purchased-before="localStoragePurchasedBefore"
                  :loading="fetchingProducts"
                  :saved-branches="localStorageBranches"
                  class="category__controls"
                  @open-branches-modal="openBranchesModal"
                  @apply-in-stock="resetCurrentPage"
                  @apply-purchased-before="resetCurrentPage"
                />

                <!-- Sorting (also stands in for the horizontal filters' own while a barcode lookup hides them):
                     a dropdown on mobile, tabs from md -->
                <div v-if="shouldShowSorting" class="category__sort">
                  <VcSelect
                    v-model="selectedSort"
                    text-field="name"
                    value-field="id"
                    :disabled="fetchingProducts"
                    :items="translatedProductSortingList"
                    :aria-label="$t('common.buttons.sort_by')"
                    class="category__sort-dropdown"
                    size="sm"
                    @change="resetCurrentPage"
                  />

                  <CategorySort
                    v-model="selectedSort"
                    :options="translatedProductSortingList"
                    :loading="fetchingProducts"
                    class="category__sort-tabs"
                    @change="resetCurrentPage"
                  />
                </div>
              </div>
            </div>

            <!-- Horizontal filters -->
            <CategoryHorizontalFilters
              v-if="isHorizontalFilters && !isBarcodeLookup"
              :facets-loading="fetchingFacets"
              :sortings="sortings"
              :loading="fetchingProducts || fetchingFacets"
              :filters="filtersToShow"
              :hide-sorting="hideSorting"
              :hide-all-filters="hideSidebar"
              @reset-facet-filters="resetFacetFilters"
              @change:filters="applyFiltersOnly($event)"
              @show-popup-sidebar="showFiltersSidebar"
              @apply-sort="resetCurrentPage"
            />

            <ActiveFilterChips
              v-if="hasSelectedFilters || isResetPageButtonShown || activeControls.length"
              class="category__active-filters"
              :filters="productsFilters.filters"
              :facets-to-hide="normalizedFacetsToHide"
              :controls="activeControls"
              @apply-filters="applyFiltersOnly"
              @cancel-control="cancelControl"
            >
              <template #actions>
                <VcChip
                  v-if="hasSelectedFilters || activeControls.length"
                  color="secondary"
                  variant="outline"
                  clickable
                  @click="resetFacetAndControlsFilters"
                >
                  <span>{{ $t("common.buttons.reset_filters") }}</span>

                  <VcIcon name="reset" />
                </VcChip>

                <VcChip v-if="isResetPageButtonShown" color="secondary" variant="outline" clickable @click="resetPage">
                  <span>{{ $t("common.buttons.reset_page") }}</span>

                  <VcIcon name="reset" />
                </VcChip>
              </template>
            </ActiveFilterChips>
          </template>

          <div ref="categoryProductsAnchor" class="category__products-anchor"></div>

          <CategoryProducts
            :card-type="cardType"
            :columns-amount-desktop="columnsAmountDesktop"
            :columns-amount-tablet="columnsAmountTablet"
            :fetching-more-products="fetchingMoreProducts"
            :fetching-products="fetchingProducts"
            :fixed-products-count="fixedProductsCount"
            :has-active-filters="hasActiveFilters"
            :items-per-page="itemsPerPage"
            :pages-count="pagesCount"
            :page-number="currentPage"
            :page-history="pageHistory"
            :products="products"
            :saved-view-mode="shownViewMode"
            :mode="catalogPaginationMode"
            :keyword="searchParams.keyword || barcodeQueryParam"
            class="category__products"
            @change-page="changeProductsPage"
            @reset-filter-keyword="handleResetFilterKeyword"
            @select-product="selectProduct"
          />

          <div class="category__products-bottom">
            <VcButton v-if="showButtonToDefaultView" color="primary" :to="{ query: { view: 'default' } }">
              {{ $t("pages.catalog.show_all_results") }}
            </VcButton>
          </div>
        </div>
      </VcLayout>
    </template>
  </div>
</template>

<script setup lang="ts">
import { useBreakpoints, useElementVisibility, useLocalStorage, watchDebounced, whenever } from "@vueuse/core";
import { omit } from "lodash-es";
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, shallowRef, toRef, toRefs, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { useAnalytics, useThemeContext } from "@/core/composables";
import { useLanguages } from "@/core/composables/useLanguages";
import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { DEFAULT_PAGE_SIZE } from "@/core/constants";
import { MODULE_XAPI_KEYS } from "@/core/constants/modules";
import { QueryParamName } from "@/core/enums";
import { globals } from "@/core/globals";
import {
  getFilterExpression,
  getFilterExpressionForAvailableIn,
  getFilterExpressionForBarcode,
  getFilterExpressionForCategorySubtree,
  getFilterExpressionForInStockVariations,
  getFilterExpressionForPurchasedBefore,
  getFilterExpressionForZeroPrice,
  getProductRoute,
} from "@/core/utilities";
import { ROUTES } from "@/router/routes/constants";
import { useCatalogBasePath } from "@/shared/catalog/composables/useCatalogBasePath";
import { useCategorySeo } from "@/shared/catalog/composables/useCategorySeo";
import { useProductSortings } from "@/shared/catalog/composables/useProductSortings";
import { CATALOG_PAGINATION_MODES, CatalogControl } from "@/shared/catalog/constants/catalog";
import { shouldOpenSingleBarcodeHit, takeUnreportedScan } from "@/shared/layout/composables/useBarcodeSearch";
import { useSearchBar } from "@/shared/layout/composables/useSearchBar.ts";
import { useSearchScore } from "@/shared/layout/composables/useSearchScore.ts";
import { LOCAL_ID_PREFIX, useShipToLocation } from "@/shared/ship-to-location/composables";
import { BREAKPOINTS } from "@/ui-kit/constants";
import { useCategory, useProducts } from "../composables";
import CategorySelector from "./category-selector.vue";
import ProductsFilters from "./products-filters.vue";
import ViewMode from "./view-mode.vue";
import type { Product } from "@/core/api/graphql/types";
import type { FiltersDisplayOrderType, ProductsFiltersType, ProductsSearchParamsType } from "@/shared/catalog";
import type { RouteLocationRaw } from "vue-router";
import ActiveFilterChips from "@/shared/catalog/components/active-filter-chips.vue";
import CategoryControls from "@/shared/catalog/components/category/category-controls.vue";
import CategoryHorizontalFilters from "@/shared/catalog/components/category/category-horizontal-filters.vue";
import CategoryProducts from "@/shared/catalog/components/category/category-products.vue";
import CategorySort from "@/shared/catalog/components/category/category-sort.vue";
import FiltersPopupSidebar from "@/shared/catalog/components/category/filters-popup-sidebar.vue";
const props = defineProps<IProps>();

const Error404 = defineAsyncComponent(() => import("@/pages/404.vue"));

const viewModes = ["grid", "list"] as const;

const CATEGORY_FACET_PARAM_NAME = "__outline_named";

// Query params that mean the shown result is no longer the plain "what does this code match" answer.
// `q` is not one: a barcode lookup does not send the keyword (see `searchParams`).
const NARROWING_QUERY_PARAMS = [QueryParamName.Facets, QueryParamName.Page, QueryParamName.Sort];

// What the empty view's reset clears: both ways a search term reaches this page.
const SEARCH_QUERY_PARAMS = [QueryParamName.SearchPhrase, QueryParamName.Barcode];

type ViewModeType = (typeof viewModes)[number];

interface IProps {
  isRoot?: boolean;
  categoryId?: string;
  title?: string;
  hideTotal?: boolean;
  hideSidebar?: boolean;
  hideControls?: boolean;
  hideSorting?: boolean;
  viewMode?: ViewModeType;
  filtersOrientation?: "vertical" | "horizontal";
  cardType?: "full" | "short";
  columnsAmountDesktop?: string;
  columnsAmountTablet?: string;
  keyword?: string;
  filter?: string;
  fixedProductsCount?: number;
  allowSetMeta?: boolean;
  showButtonToDefaultView?: boolean;
  filtersDisplayOrder?: FiltersDisplayOrderType;
  facetsToHide?: string[];
  /** Overrides the default store currency when fetching products (e.g. for loyalty catalog). */
  currencyCodeOverride?: string;
}

const { allowSetMeta } = toRefs(props);
const filtersDisplayOrder = toRef(props, "filtersDisplayOrder");
const facetsToHide = toRef(props, "facetsToHide");

const { catalogId, currencyCode: defaultCurrencyCode } = globals;
const currencyCode = computed(() => props.currencyCodeOverride || defaultCurrencyCode);

const breakpoints = useBreakpoints(BREAKPOINTS);
const isMobile = breakpoints.smaller("md");
// Below lg the filters live in the popup sidebar, opened by the toolbar's filters button.
const isMobileLg = breakpoints.smaller("lg");

const isCategoryNotFound = ref(false);

const route = useRoute();
const router = useRouter();

const { isCategoryScope } = useSearchScore();

const normalizedFacetsToHide = computed(() => {
  return facetsToHide.value?.map((facet) => String(facet).toLowerCase()) ?? [];
});

const isResetPageButtonShown = computed(() => {
  return (
    catalogPaginationMode.value === CATALOG_PAGINATION_MODES.loadMore &&
    !!route.query.page &&
    Number(route.query.page) > 1
  );
});

const catalogPaginationMode = computed(
  () => themeContext.value?.settings?.catalog_pagination_mode ?? CATALOG_PAGINATION_MODES.infiniteScroll,
);

const filtersToShow = computed(() => {
  if (!facetsToHide.value?.length) {
    return productsFilters.value;
  }

  return {
    ...productsFilters.value,
    facets: productsFilters.value.facets.filter(
      (facet) => !normalizedFacetsToHide.value.includes(facet.paramName.toLowerCase()),
    ),
  };
});

const categoryFacets = computed(() => {
  return filtersToShow.value.facets.find((el) => el.paramName === CATEGORY_FACET_PARAM_NAME)?.values ?? [];
});

const { themeContext } = useThemeContext();
const {
  facetsQueryParam,
  fetchingMoreProducts,
  fetchingProducts,
  fetchingFacets,
  hasSelectedFacets,
  hasSelectedFilters,
  isFiltersSidebarVisible,
  localStorageBranches,
  localStorageInStock,
  localStoragePurchasedBefore,
  pagesCount,
  pageHistory,
  products,
  productsFilters,
  searchQueryParam,
  sortQueryParam,
  sortings,
  totalProductsCount,
  preserveUserQueryQueryParam,
  barcodeQueryParam,
  isBarcodeLookup,

  applyFilters: _applyFilters,
  applyFiltersOnly,
  fetchProducts: _fetchProducts,
  fetchMoreProducts,
  hideFiltersSidebar,
  openBranchesModal,

  resetFacetFilters,
  resetFacetAndControlsFilters,
  resetSearchKeyword,
  showFiltersSidebar,

  currentPage,
  updateCurrentPage,
  resetCurrentPage,
} = useProducts({
  filtersDisplayOrder,
  useQueryParams: true,
  withFacets: true,
  catalogPaginationMode: catalogPaginationMode.value,
  facetsToHide: normalizedFacetsToHide.value,
  currencyCodeOverride: () => props.currencyCodeOverride,
  preserveProductsWhileFetching: true,
});
const {
  loading: loadingCategory,
  category: currentCategory,
  fetchCategory,
} = useCategory({
  currencyCodeOverride: () => props.currencyCodeOverride,
});
const { analytics } = useAnalytics();
const { updateLocalizedUrl } = useLanguages();

const { selectedAddress } = useShipToLocation();

const savedViewMode = useLocalStorage<ViewModeType>("viewMode", "grid");

// Whole rows of the grid at any width, so `?page=N` starts at the same card on every screen: 12 cards are whole
// rows of 1, 2, 3 and 4 columns, every count the grid shows.
const GRID_ROWS_MULTIPLE = 12;
const itemsPerPage = ref(Math.ceil(DEFAULT_PAGE_SIZE / GRID_ROWS_MULTIPLE) * GRID_ROWS_MULTIPLE);

const stickyMobileHeaderAnchor = shallowRef<HTMLElement | null>(null);
const stickyMobileHeaderAnchorIsVisible = useElementVisibility(stickyMobileHeaderAnchor);
const stickyMobileHeaderIsVisible = computed<boolean>(() => !stickyMobileHeaderAnchorIsVisible.value && isMobile.value);

const isHorizontalFilters = computed(() => !isMobileLg.value && props.filtersOrientation === "horizontal");
const hideViewModeSelector = computed(() => {
  return !!props.viewMode && viewModes.includes(props.viewMode);
});
const shownViewMode = computed(() =>
  props.viewMode && hideViewModeSelector.value ? props.viewMode : savedViewMode.value,
);

const reportedPositions = new Map<string, { page: number; index: number }>();

// A lookup ignores `q`, so analytics report the scanned code as its term.
const searchTerm = computed(() => (isBarcodeLookup.value ? barcodeQueryParam.value : searchQueryParam.value));

const catalogBasePath = useCatalogBasePath();
const redirectedBarcodes = new Set<string>();

const filteredOnlyBySearch = computed(() => {
  return !hasSelectedFilters.value && (!!searchQueryParam.value || isBarcodeLookup.value);
});
const emptyViewSearchOnly = computed(() => {
  return filteredOnlyBySearch.value && products.value.length === 0 && !fetchingProducts.value;
});
const hideAllControls = computed(() => {
  return emptyViewSearchOnly.value;
});
const shouldShowControls = computed(() => {
  // Below lg the popup sidebar carries them; when the page hides it, the bar does from md.
  const controlsInPopup = isMobileLg.value && !props.hideSidebar;

  return (
    !props.hideControls && !isBarcodeLookup.value && !isMobile.value && !controlsInPopup && !isHorizontalFilters.value
  );
});
const shouldShowSorting = computed(() => {
  return !props.hideSorting && (!isHorizontalFilters.value || isBarcodeLookup.value);
});

const isSidebarVisible = computed(() => {
  return (
    !props.hideSidebar &&
    !isMobileLg.value &&
    !isHorizontalFilters.value &&
    !emptyViewSearchOnly.value &&
    !isBarcodeLookup.value
  );
});
const showProductsCount = computed(() => {
  return !fetchingProducts.value && !props.hideTotal && !props.fixedProductsCount && !emptyViewSearchOnly.value;
});
// The category's first image, the one its SEO image is taken from too (`useCategorySeo`).
const categoryImageUrl = computed(() => currentCategory.value?.images?.[0]?.url);

const activeControls = computed(() => {
  // A barcode lookup does not apply them, so no chip (nor "Reset filters") may claim one.
  if (isBarcodeLookup.value) {
    return [];
  }

  const controls = [];

  if (localStorageInStock.value) {
    controls.push({
      label: t("pages.catalog.instock_filter_card.checkbox_label"),
      value: CatalogControl.InStock,
    });
  }
  if (localStoragePurchasedBefore.value) {
    controls.push({
      label: t("pages.catalog.purchased_before_filter_card.checkbox_label"),
      value: CatalogControl.PurchasedBefore,
    });
  }
  if (localStorageBranches.value.length) {
    controls.push({
      label: `${t("pages.catalog.branch_availability_filter_card.available_in")} ${t("pages.catalog.branch_availability_filter_card.branches", { n: localStorageBranches.value.length })}`,
      value: CatalogControl.Branches,
    });
  }

  return controls;
});

// A barcode lookup applies none of them (see `searchParams`), so the empty view must not offer a reset.
const hasActiveFilters = computed(() => {
  return (
    !isBarcodeLookup.value &&
    (hasSelectedFilters.value ||
      localStorageInStock.value ||
      localStoragePurchasedBefore.value ||
      !!localStorageBranches.value.length)
  );
});

const categoryComponentAnchor = shallowRef<HTMLElement | null>(null);
const categoryComponentAnchorIsVisible = useElementVisibility(categoryComponentAnchor);

useCategorySeo({ category: currentCategory, allowSetMeta, categoryComponentAnchorIsVisible });

const categoryProductsAnchor = shallowRef<HTMLElement | null>(null);

const { t } = useI18n();

const { sortList: translatedProductSortingList, selectedSort } = useProductSortings(sortings, sortQueryParam);

function cancelControl(control: CatalogControl) {
  switch (control) {
    case CatalogControl.InStock:
      localStorageInStock.value = false;
      break;
    case CatalogControl.PurchasedBefore:
      localStoragePurchasedBefore.value = false;
      break;
    case CatalogControl.Branches:
      localStorageBranches.value = [];
      break;
  }

  void fetchProducts();
}

function getSelectedAddressArgs(): {
  selectedAddressId: string | undefined;
  selectedAddress: string | undefined;
} {
  const selectedAddressIdValue = selectedAddress.value?.id?.startsWith(LOCAL_ID_PREFIX)
    ? undefined
    : selectedAddress.value?.id;
  const selectedAddressValue = selectedAddressIdValue
    ? undefined
    : JSON.stringify(omit(selectedAddress.value, ["id", "isDefault", "isFavorite"]));
  return {
    selectedAddressId: selectedAddressIdValue,
    selectedAddress: selectedAddressValue,
  };
}

const searchParams = computed<ProductsSearchParamsType>(() => ({
  ...getSelectedAddressArgs(),
  categoryId: props.categoryId,
  itemsPerPage: props.fixedProductsCount || itemsPerPage.value,
  sort: sortQueryParam.value,
  // A barcode lookup is exact, so the keyword is intentionally not sent: `?q` must neither narrow nor empty it.
  keyword: isBarcodeLookup.value ? "" : searchQueryParam.value || props.keyword,
  // A lookup identifies the item the shopper holds, so neither the URL's facets nor the in-stock,
  // purchased-before and branch preferences may hide it.
  filter: (isBarcodeLookup.value
    ? [props.filter, getFilterExpressionForBarcode(barcodeQueryParam.value)]
    : [
        props.filter,
        facetsQueryParam.value,
        getFilterExpressionForInStockVariations(localStorageInStock.value),
        getFilterExpressionForPurchasedBefore(localStoragePurchasedBefore.value),
        getFilterExpressionForAvailableIn(localStorageBranches.value),
      ]
  )
    .filter(Boolean)
    .join(" "),
  preserveUserQuery: !!preserveUserQueryQueryParam.value,
}));

const { getSettingValue } = useModuleSettings(MODULE_XAPI_KEYS.MODULE_ID);

function applyFilters(newFilters: ProductsFiltersType): void {
  void _applyFilters(newFilters);
}

async function changeProductsPage(pageNumber: number): Promise<void> {
  // While a new query loads, the kept cards and page count still answer the old one.
  if (fetchingProducts.value || pageNumber > pagesCount.value) {
    return;
  }

  updateCurrentPage(pageNumber);

  const { items, isSuperseded } = await fetchMoreProducts({
    ...searchParams.value,
    page: currentPage.value,
  });

  if (isSuperseded) {
    return;
  }

  /**
   * Send Google Analytics event for products on next page.
   */
  reportItemList(items, currentPage.value);

  if (searchTerm.value) {
    trackViewSearchResults();
  }
}

async function fetchProducts(): Promise<void> {
  const requestedBarcode = barcodeQueryParam.value;
  const wasNarrowed = NARROWING_QUERY_PARAMS.some((paramName) => !!route.query[paramName]);
  // Taken as the request starts, so a request that fails leaves no report for a later one to send.
  const reportsScan = takeUnreportedScan(requestedBarcode);

  const result = await _fetchProducts(searchParams.value);

  // The scan's `search` event, with what it found, as the full-text path sends it from the search bar.
  if (reportsScan) {
    analytics("search", requestedBarcode, result.items, result.totalCount);
  }

  // A single hit leaves for the product page, so this list is never seen and must not be reported.
  if (openSingleBarcodeHit(requestedBarcode, wasNarrowed, result)) {
    return;
  }

  // The term and the count on the page are the newer request's by now, which reports them itself.
  if (result.isSuperseded) {
    return;
  }

  /**
   * Send Google Analytics event for products.
   */
  reportedPositions.clear();
  reportItemList(products.value, currentPage.value);

  if (searchTerm.value) {
    trackViewSearchResults();
  }
}

function openSingleBarcodeHit(
  requestedBarcode: string,
  wasNarrowed: boolean,
  result: { items: Product[]; totalCount: number },
): boolean {
  const canOpen = shouldOpenSingleBarcodeHit({
    requestedBarcode,
    currentBarcode: barcodeQueryParam.value,
    wasNarrowed,
    redirectedBarcodes,
    totalCount: result.totalCount,
    itemCount: result.items.length,
  });

  if (!canOpen) {
    return false;
  }

  redirectedBarcodes.add(requestedBarcode);

  const [product] = result.items;

  void router.replace(getProductRoute(product.id, product.slug, catalogBasePath.value));

  return true;
}

function trackViewSearchResults(): void {
  analytics("viewSearchResults", searchTerm.value, {
    visible_items: products.value.map((product) => ({ code: product.code })),
    results_count: totalProductsCount.value,
    results_page: currentPage.value,
  });
}

function getCategoryListProperties(page: number): Record<string, string | undefined> {
  // The search page loads no category; elsewhere a keyword list can render before its category loads.
  if (route.name === ROUTES.SEARCH.NAME || (!currentCategory.value && searchTerm.value)) {
    return {
      item_list_id: `search_results_page_${page}`,
      item_list_name: `Search results (page ${page})`,
      related_type: "search",
    };
  }

  return {
    item_list_id: `category_${currentCategory.value?.slug}_page_${page}`,
    item_list_name: `Category "${currentCategory.value?.name}" (page ${page})`,
    related_id: currentCategory.value?.id,
    related_type: "category",
  };
}

function reportItemList(items: Product[], page: number): void {
  items.forEach((item, index) => reportedPositions.set(item.id, { page, index }));
  analytics("viewItemList", items, getCategoryListProperties(page));
}

function selectProduct(product: Product): void {
  const position = reportedPositions.get(product.id);
  analytics(
    "selectItem",
    product,
    position
      ? { ...getCategoryListProperties(position.page), index: position.index }
      : getCategoryListProperties(currentPage.value),
  );
}

function resetPage() {
  void resetCurrentPage();
  void fetchProducts();
}

async function handleResetFilterKeyword() {
  const hadKeyword = !!searchQueryParam.value || isBarcodeLookup.value;

  if (isBarcodeLookup.value) {
    // One navigation: two param writes in a row both start from the old query, so the second restores `q`.
    await router.push({ hash: route.hash, query: omit(route.query, SEARCH_QUERY_PARAMS) });
  } else {
    resetSearchKeyword();
  }

  await resetFacetAndControlsFilters({ skipPageReset: true });

  if (!hadKeyword) {
    return;
  }

  const back = router.options.history.state?.back;

  if (!back || !isRouteLocationRaw(back)) {
    return;
  }

  const previousResolvedRoute = router.resolve(back);

  if (previousResolvedRoute.matched.length <= 0) {
    return;
  }

  if (isCategoryScope.value) {
    void router.replace({
      ...previousResolvedRoute,
      query: omit(previousResolvedRoute.query, SEARCH_QUERY_PARAMS),
    });
  } else {
    const catalogQuery = router.currentRoute.value.name === ROUTES.SEARCH.NAME ? router.currentRoute.value.query : {};
    const catalogQueryWithoutSearch = omit(catalogQuery, SEARCH_QUERY_PARAMS);

    void router.replace({ name: ROUTES.CATALOG.NAME, query: catalogQueryWithoutSearch });
  }
}

function isRouteLocationRaw(value: unknown): value is RouteLocationRaw {
  if (typeof value === "string") {
    return true;
  }
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    return "path" in record || "name" in record;
  }
  return false;
}

whenever(() => !isMobileLg.value, hideFiltersSidebar);
const { addScopeItem, removeScopeItemByType, setQueryScope, prepareScope } = useSearchScore();

const { clearSearchResults } = useSearchBar();

watch(
  () => props.categoryId,
  async (categoryId, _previous, onCleanup) => {
    if (categoryId || props.isRoot) {
      isCategoryNotFound.value = false;

      setQueryScope(searchQueryParam.value);

      const finishPreparing = categoryId ? prepareScope() : undefined;
      let isCancelled = false;
      onCleanup(() => {
        isCancelled = true;
        finishPreparing?.();
      });

      const { zero_price_product_enabled } = themeContext.value.settings;
      const catalog_empty_categories_enabled = getSettingValue(MODULE_XAPI_KEYS.CATALOG_EMPTY_CATEGORIES_ENABLED);

      const productFilter = catalog_empty_categories_enabled
        ? undefined
        : getFilterExpression([
            getFilterExpressionForCategorySubtree({ catalogId, categoryId }),
            getFilterExpressionForZeroPrice(!!zero_price_product_enabled, currencyCode.value),
            getFilterExpressionForInStockVariations(true),
          ]);
      let data;
      try {
        data = await fetchCategory({
          categoryId,
          maxLevel: 1,
          onlyActive: true,
          productFilter,
        });
      } finally {
        finishPreparing?.();
      }

      if (isCancelled) {
        return;
      }

      if (!props.isRoot) {
        isCategoryNotFound.value = !data;
      }

      updateLocalizedUrl(data?.category?.slug);
    }
  },
  { immediate: true },
);

watch(
  () => currentCategory.value?.id,
  () => {
    if (currentCategory.value) {
      changeSearchBarScope(currentCategory.value.id, currentCategory.value.name);
    }
  },
);

watch(searchQueryParam, (value) => {
  setQueryScope(value);
  void resetCurrentPage();
});

// A new scan starts from the first page, as a new keyword does.
watch(barcodeQueryParam, () => {
  void resetCurrentPage();
});

watchDebounced(
  computed(() => JSON.stringify(searchParams.value)),
  () => {
    void fetchProducts();
  },
  {
    debounce: 20,
    flush: "post",
    immediate: true,
  },
);

watchDebounced(
  computed(() => JSON.stringify(searchParams.value)),
  () => {
    if (categoryProductsAnchor.value && (!isHorizontalFilters.value || isMobile.value)) {
      categoryProductsAnchor.value.scrollIntoView({ block: "center" });
    }
  },
  {
    debounce: 20,
  },
);

function changeSearchBarScope(categoryId: string, label?: string) {
  clearCategoryScope();

  if (!label) {
    return;
  }

  addScopeItem({
    filter: getFilterExpressionForCategorySubtree({ catalogId, categoryId }),
    label,
    id: categoryId,
    type: "category",
  });
}

onBeforeUnmount(() => {
  clearCategoryScope();
  document.body.style.overflowAnchor = "auto";
});

function clearCategoryScope() {
  removeScopeItemByType("category");

  if (!isMobileLg.value) {
    clearSearchResults();
  }
}

onMounted(() => {
  document.body.style.overflowAnchor = "none";
});
</script>

<style lang="scss">
.category {
  // Draws nothing unless the category has a picture: then, from md, the heading and the picture share a row.
  &__intro {
    @apply contents;

    &--pictured {
      @media (min-width: theme("screens.md")) {
        @apply grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-x-5;
      }
    }
  }

  // Plain containers that draw nothing. Below md the layout's column has no box and its items are the layout's flex
  // items, whose margins do not collapse; these have no box there either, so their items keep that spacing.
  &__heading,
  &__listing {
    @media (width < theme("screens.md")) {
      @apply contents;
    }
  }

  &__breadcrumbs {
    @apply mb-2.5;

    @media (min-width: theme("screens.md")) {
      @apply mb-4;
    }
  }

  &__selector {
    @apply mb-4;

    @media (min-width: theme("screens.md")) {
      @apply mb-5;
    }
  }

  &__title {
    --vc-typography-text-transform: none;
  }

  &__title-skeleton {
    @apply inline-block w-48 bg-neutral-200;

    @media (min-width: theme("screens.md")) {
      @apply w-64;
    }
  }

  &__products-count {
    @apply -top-1 ms-2 whitespace-nowrap text-sm font-normal normal-case text-neutral;

    @media (min-width: theme("screens.lg")) {
      @apply top-[-0.5em] text-base;
    }
  }

  &__products-total {
    @apply me-1;
  }

  // Decorative, from md only (lazy, so a phone does not download it). At least as tall as soft's heading plate, and as
  // tall as the heading when that grows.
  &__picture {
    @apply relative hidden min-h-[8.75rem] overflow-hidden rounded-[--vc-radius];

    @media (min-width: theme("screens.md")) {
      @apply block;
    }
  }

  // Out of the flow: the image's own size never sets the row's height.
  &__image {
    --vc-image-object-fit: cover;

    @apply absolute inset-0 size-full;
  }

  &__filters {
    @apply flex items-center gap-3 my-3;

    &:empty {
      @apply h-2;
    }

    @media (min-width: theme("screens.md")) {
      @apply mb-3.5 mt-3 flex-wrap;
    }

    @media (min-width: theme("screens.xl")) {
      @apply gap-x-6;
    }

    // Pinned flush under the sticky app header, which publishes its height. It stays under the header's layer, so the
    // header's own overlays (the search panel) cover it.
    &--sticky {
      @apply sticky top-[var(--vc-app-header-height,0px)] z-30 -mx-6 bg-additional-50 px-5 py-3 shadow-lg;
    }
  }

  // Opens the popup sidebar, where the filters live below lg; it leads the bar's row.
  &__facets-button {
    @apply order-first;

    @media (min-width: theme("screens.lg")) {
      @apply hidden;
    }
  }

  // Switches and sorting: from xl they end the view mode's row; md–xl their own row (switches at the start, sorting
  // at the end); below md the bar's row.
  &__filters-right {
    @apply flex flex-wrap items-center gap-5;

    @media (width < theme("screens.md")) {
      @apply contents;
    }

    @media (min-width: theme("screens.md")) and (width < theme("screens.xl")) {
      @apply w-full;
    }

    @media (min-width: theme("screens.xl")) {
      @apply ms-auto;
    }
  }

  &__sort {
    @apply flex items-center;

    @media (width < theme("screens.md")) {
      @apply grow;
    }

    // At the row's end with or without the switches.
    @media (min-width: theme("screens.md")) and (width < theme("screens.xl")) {
      @apply ms-auto;
    }
  }

  &__sort-dropdown {
    @apply w-full;

    @media (min-width: theme("screens.md")) {
      @apply hidden;
    }
  }

  &__sort-tabs {
    @media (width < theme("screens.md")) {
      @apply hidden;
    }
  }

  &__view-mode {
    @apply order-last;

    @media (min-width: theme("screens.md")) {
      @apply order-first me-auto;
    }
  }

  &__products-bottom {
    @apply my-8 text-center;
  }
}
</style>
