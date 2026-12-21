<template>
  <div class="category-products">
    <template v-if="products.length || fetchingProducts">
      <div
        v-if="mode === CATALOG_PAGINATION_MODES.loadMore && minVisitedPage > 1"
        class="category-products__pagination category-products__pagination--previous"
      >
        <VcButton
          v-if="products.length"
          class="category-products__load-button"
          size="sm"
          :loading="fetchingMoreProducts && pageNumber < minVisitedPage"
          prepend-icon="arrow-left"
          @click="loadPreviousPage"
        >
          {{ $t("pages.catalog.load_previous_page") }}
        </VcButton>
      </div>

      <div
        :class="`category-products__list category-products__list--${savedViewMode}`"
        :data-test-id="`products-${savedViewMode}-view`"
      >
        <template v-if="fetchingProducts">
          <component :is="skeletonComponent" v-for="i in itemsPerPage" :key="i" />
        </template>

        <template v-else>
          <ProductCard
            v-for="(item, index) in products"
            :key="item.id"
            :loading="fetchingProducts"
            :view-mode="savedViewMode"
            :lazy="index >= lazyCardsCount"
            :product="item"
            :browser-target="browserTarget"
            :card-type="cardType"
            @link-click="sendGASelectItemEvent"
          />
        </template>
      </div>

      <VcInfinityScrollLoader
        v-if="mode === CATALOG_PAGINATION_MODES.infiniteScroll && !Number(fixedProductsCount)"
        :loading="fetchingProducts || fetchingMoreProducts"
        :is-page-limit-reached="pageNumber >= PAGE_LIMIT"
        :page-number="pageNumber"
        :pages-count="pagesCount"
        test-id="category-endless-scroll-loader"
        distance="400"
        class="category-products__infinity"
        @visible="$emit('changePage', pageNumber + 1)"
      />

      <div
        v-if="mode === CATALOG_PAGINATION_MODES.loadMore && maxVisitedPage < pagesCount"
        class="category-products__pagination category-products__pagination--next"
      >
        <VcButton
          :loading="fetchingMoreProducts && pageNumber > maxVisitedPage"
          append-icon="arrow-right"
          size="sm"
          @click="loadNextPage"
        >
          {{ $t("pages.catalog.load_next_page") }}
        </VcButton>
      </div>

      <VcScrollTopButton />
    </template>

    <!-- Empty view -->
    <VcEmptyView
      v-else
      :text="
        hasSearchOrFilters
          ? $t('pages.catalog.empty_states.no_results.title')
          : $t('pages.catalog.empty_states.no_data.title')
      "
      :description="
        hasSearchOrFilters
          ? $t('pages.catalog.empty_states.no_results.description')
          : $t('pages.catalog.empty_states.no_data.description')
      "
      :variant="hasSearchOrFilters ? 'search' : 'empty'"
      icon="catalog"
    >
      <template v-if="hasSearchOrFilters" #button>
        <VcButton variant="outline" color="secondary" prepend-icon="reset" @click="$emit('resetFilterKeyword')">
          {{ $t("pages.catalog.no_products_button") }}
        </VcButton>
      </template>
    </VcEmptyView>
  </div>
</template>

<script setup lang="ts">
import { computed, toRef } from "vue";
import { useBrowserTarget } from "@/core/composables";
import { DEFAULT_PAGE_SIZE, PAGE_LIMIT } from "@/core/constants";
import { ProductCard, ProductSkeletonGrid, ProductSkeletonList } from "@/shared/catalog/components";
import { CATALOG_PAGINATION_MODES } from "@/shared/catalog/constants/catalog";
import { useBreakpoints } from "@/ui-kit/composables";
import { BREAKPOINTS } from "@/ui-kit/constants";
import type { Product } from "@/core/api/graphql/types";
import type { CatalogPaginationModeType } from "@/shared/catalog/types/catalog";

const emit = defineEmits<IEmits>();

const props = withDefaults(defineProps<IProps>(), {
  mode: CATALOG_PAGINATION_MODES.infiniteScroll,
  itemsPerPage: DEFAULT_PAGE_SIZE,
  viewMode: "grid",
  columnsAmountTablet: "3",
  columnsAmountDesktop: "4",
});

interface IProps {
  cardType?: "full" | "short";
  columnsAmountDesktop?: string;
  columnsAmountTablet?: string;
  fetchingMoreProducts: boolean;
  fetchingProducts: boolean;
  fixedProductsCount?: number;
  hasActiveFilters: boolean;
  keyword?: string;
  itemsPerPage?: number;
  pagesCount: number;
  pageHistory: Readonly<number[]>;
  pageNumber: number;
  products: Product[];
  savedViewMode: "grid" | "list";
  mode?: CatalogPaginationModeType;
}

interface IEmits {
  (event: "changePage", pageNumber: number): void;
  (event: "selectProduct", product: Product): void;
  (event: "resetFilterKeyword"): void;
}

const { browserTarget } = useBrowserTarget();

function loadPreviousPage() {
  emit("changePage", minVisitedPage.value - 1);
}

function loadNextPage() {
  emit("changePage", maxVisitedPage.value + 1);
}

const pageNumber = toRef(props, "pageNumber");
const pageHistory = toRef(props, "pageHistory");

const minVisitedPage = computed(() => Math.min(...pageHistory.value));
const maxVisitedPage = computed(() => Math.max(...pageHistory.value));

const breakpoints = useBreakpoints(BREAKPOINTS);

const hasSearchOrFilters = computed<boolean>(() => props.hasActiveFilters || !!props.keyword);

const skeletonComponent = computed(() => (props.savedViewMode === "list" ? ProductSkeletonList : ProductSkeletonGrid));

const columns = computed(() => ({
  null: 1,
  xs: 2,
  md: Number(props.columnsAmountTablet),
  xl: Number(props.columnsAmountDesktop),
}));

const lazyCardsCount = computed(() => {
  if (props.savedViewMode === "grid") {
    return getGridLazyCardsCount();
  }
  if (props.savedViewMode == "list") {
    return getListLazyCardsCount();
  }
  return 0;
});

function getGridLazyCardsCount() {
  const rowCount = 2;
  if (breakpoints.isSmaller("xs")) {
    return columns.value.null;
  }
  if (breakpoints.isInBetween("xs", "md")) {
    return columns.value.xs * rowCount;
  }
  if (breakpoints.isInBetween("md", "xl")) {
    return columns.value.md * rowCount;
  }
  if (breakpoints.isGreaterOrEqual("xl")) {
    return columns.value.xl * rowCount;
  }
  return 0;
}

function getListLazyCardsCount() {
  if (breakpoints.isSmaller("xs")) {
    return 2;
  }
  if (breakpoints.isInBetween("xs", "sm")) {
    return 4;
  }
  if (breakpoints.isInBetween("sm", "lg")) {
    return 6;
  }
  if (breakpoints.isInBetween("lg", "2xl")) {
    return 4;
  }
  if (breakpoints.isGreaterOrEqual("2xl")) {
    return 5;
  }
  return 0;
}

function sendGASelectItemEvent(product: Product): void {
  emit("selectProduct", product);
}
</script>

<style lang="scss">
.category-products {
  --vc-product-title-font-size: theme("fontSize.sm");
  --columnsAmountTablet: v-bind(props.columnsAmountTablet);
  --columnsAmountDesktop: v-bind(props.columnsAmountDesktop);

  &__list {
    &--grid {
      @apply grid gap-5;

      @media (min-width: theme("screens.xs")) {
        @apply grid-cols-2;
      }

      @media (min-width: theme("screens.md")) {
        grid-template-columns: repeat(var(--columnsAmountTablet), minmax(0, 1fr));
      }

      @media (min-width: theme("screens.xl")) {
        grid-template-columns: repeat(var(--columnsAmountDesktop), minmax(0, 1fr));
      }

      @media print {
        @apply grid-cols-4 gap-3;
      }
    }

    &--list {
      @apply -mx-5 divide-y space-y-2;

      @media (min-width: theme("screens.md")) {
        @apply divide-y-0 mx-0 space-y-3.5;
      }
    }
  }

  &__pagination {
    @apply flex justify-center;

    &--previous {
      @apply -mt-2 mb-6;
    }

    &--next {
      @apply mt-6;
    }
  }

  &__load-button {
    @apply mt-4;
  }

  &__infinity {
    @apply mt-8;
  }
}
</style>
