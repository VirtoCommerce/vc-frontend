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
          :disabled="fetchingProducts"
          :loading="fetchingMoreProducts && pageNumber < minVisitedPage"
          prepend-icon="arrow-left"
          @click="loadPreviousPage"
        >
          {{ $t("pages.catalog.load_previous_page") }}
        </VcButton>
      </div>

      <!-- The listing's width, not the window's, sets the columns. The scroll-to-top button stays out of this
           container: its layout containment would hold the button's fixed position. -->
      <div ref="view" class="category-products__view">
        <CategoryProductsHead v-if="viewMode === 'list'" class="category-products__head" />

        <div
          ref="list"
          :class="`category-products__list category-products__list--${viewMode}`"
          :data-test-id="`products-${viewMode}-view`"
          :aria-busy="fetchingProducts"
        >
          <!-- A new query keeps the cards it replaces until its own arrive: skeletons only stand in for no cards. -->
          <template v-if="fetchingProducts && !products.length">
            <component :is="skeletonComponent" v-for="i in itemsPerPage" :key="i" />
          </template>

          <template v-else>
            <ProductCard
              v-for="(item, index) in products"
              :key="item.id"
              :ref="(card) => setCard(item.id, card)"
              :loading="fetchingProducts"
              :view-mode="viewMode"
              :lazy="index >= lazyCardsCount"
              :product="item"
              :browser-target="browserTarget"
              :card-type="cardType"
              @link-click="sendGASelectItemEvent"
            />
          </template>
        </div>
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
          :disabled="fetchingProducts"
          :loading="fetchingMoreProducts && pageNumber > maxVisitedPage"
          append-icon="arrow-right"
          size="sm"
          @click="loadNextPage"
        >
          {{ $t("pages.catalog.load_next_page") }}
        </VcButton>
      </div>

      <VcScrollTopButton v-if="showScrollTop" />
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
import { useResizeObserver, useWindowScroll } from "@vueuse/core";
import { computed, onMounted, ref, toRef, useTemplateRef, watch } from "vue";
import { useBrowserTarget } from "@/core/composables";
import { DEFAULT_PAGE_SIZE, PAGE_LIMIT } from "@/core/constants";
import { ProductCard, ProductSkeletonGrid, ProductSkeletonList } from "@/shared/catalog/components";
import { useCardsMotion } from "@/shared/catalog/composables/useCardsMotion";
import { CATALOG_PAGINATION_MODES } from "@/shared/catalog/constants/catalog";
import { useBreakpoints } from "@/ui-kit/composables";
import { BREAKPOINTS } from "@/ui-kit/constants";
import CategoryProductsHead from "./category-products-head.vue";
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

// The grid's rows whose photos load at once; the rest load as they near the screen.
const EAGER_GRID_ROWS = 2;
const COLUMNS_PROPERTY = "--category-products-columns";
// The scroll-to-top button is a phone's and a tablet's, past the first screenful.
const SCROLL_TOP_OFFSET = 400;

const view = useTemplateRef<HTMLElement>("view");
const list = useTemplateRef<HTMLElement>("list");

// The view the cards are drawn in: a switch fades the old one out first.
const { setCard, layout: viewMode } = useCardsMotion(
  () => props.products.map(({ id }) => id),
  () => props.savedViewMode,
  list,
);

const skeletonComponent = computed(() => (viewMode.value === "list" ? ProductSkeletonList : ProductSkeletonGrid));

const isMobile = breakpoints.smaller("lg");
const { y: scrollTop } = useWindowScroll();
// One flag, not the scroll offset, in the render: the listing renders again only when the button comes or goes.
const showScrollTop = computed(() => isMobile.value && scrollTop.value > SCROLL_TOP_OFFSET);

const gridColumns = ref(1);

// The styles set the columns for the listing's width; the count is read from them, never worked out twice.
function readGridColumns(): void {
  if (!list.value) {
    return;
  }

  const count = Number.parseInt(getComputedStyle(list.value).getPropertyValue(COLUMNS_PROPERTY), 10);

  if (count > 0) {
    gridColumns.value = count;
  }
}

onMounted(readGridColumns);
useResizeObserver(view, readGridColumns);
watch(() => [viewMode.value, props.columnsAmountTablet, props.columnsAmountDesktop], readGridColumns, {
  flush: "post",
});

const lazyCardsCount = computed(() =>
  viewMode.value === "grid" ? gridColumns.value * EAGER_GRID_ROWS : getListLazyCardsCount(),
);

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

  &__view {
    @apply @container/category-products;
  }

  &__head {
    @apply mb-2;

    // The cards drop their add-to-cart cell on paper, so the columns would no longer match the headings.
    @media print {
      @apply hidden;
    }
  }

  // The script reads the column count to load the photos of the first rows at once: a list has one.
  &__list {
    --category-products-columns: 1;

    // Two columns from containers.md, the tablet's count from containers.2xl, the desktop's from containers.4xl: with
    // the default counts no card is narrower than 13rem.
    &--grid {
      grid-template-columns: repeat(var(--category-products-columns), minmax(0, 1fr));

      @apply grid gap-5;

      @container category-products (min-width: theme("containers.md")) {
        --category-products-columns: 2;
      }

      @container category-products (min-width: theme("containers.2xl")) {
        --category-products-columns: var(--columnsAmountTablet);
      }

      @container category-products (min-width: theme("containers.4xl")) {
        --category-products-columns: var(--columnsAmountDesktop);
      }

      @media print {
        --category-products-columns: 4;

        @apply gap-3;
      }
    }

    &--list {
      @apply -mx-5 divide-y space-y-2;

      @media (min-width: theme("screens.md")) {
        @apply divide-y-0 mx-0 space-y-3.5;
      }

      // A sheet has no side padding for the negative margins to fill, so they would cut the prices off.
      @media print {
        @apply mx-0;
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
