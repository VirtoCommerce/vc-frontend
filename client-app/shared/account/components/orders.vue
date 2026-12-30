<template>
  <div class="orders">
    <div class="orders__toolbar">
      <div class="orders__search-bar">
        <!-- Desktop filters popover -->
        <OrdersDesktopFilters v-if="!isMobile" :order-scope="orderScope" :loading="ordersLoading" />

        <!-- Mobile filters -->
        <OrdersMobileFilters v-if="isMobile" :order-scope="orderScope" :loading="ordersLoading" />

        <div class="orders__search-input-wrapper">
          <VcInput
            v-model="localKeyword"
            maxlength="64"
            clearable
            class="orders__search-input"
            :disabled="ordersLoading"
            :placeholder="$t('pages.account.orders.search_placeholder')"
            @keydown.enter="applyKeyword"
            @clear="resetKeyword"
          >
            <template #append>
              <VcButton
                :disabled="ordersLoading"
                :aria-label="$t('common.buttons.search_orders')"
                icon="search"
                icon-size="1.25rem"
                @click="applyKeyword"
              />
            </template>
          </VcInput>
        </div>
      </div>

      <div v-if="$slots['view-switch']" class="orders__view-switch">
        <slot name="view-switch" />
      </div>
    </div>

    <OrdersFilterChips
      v-if="statusChips.length || !isFilterEmpty"
      :items="statusChips"
      :selected="appliedFilterData.statuses"
      :legend="$t('shared.account.orders_filter.status_label')"
      test-id-prefix="order-status"
      @toggle="toggleStatusFilter"
    >
      <template v-if="!isFilterEmpty" #append>
        <div class="orders__chips">
          <VcChip
            v-for="item in otherFilterChipsItems"
            :key="item.value"
            class="orders__chip orders__chip--applied"
            color="secondary"
            closable
            rounded
            @close="removeFilterChipsItem(item)"
          >
            {{ item.label }}
          </VcChip>

          <VcChip class="orders__chip" color="secondary" variant="outline" clickable rounded @click="resetFilters">
            <span>{{ $t("common.buttons.reset_filters") }}</span>

            <VcIcon name="reset" />
          </VcChip>
        </div>
      </template>
    </OrdersFilterChips>

    <p class="orders__search-summary" :class="{ 'orders__search-summary--empty': !orders.length }" aria-live="polite">
      <template v-if="appliedKeyword">
        {{ searchSummary }}
      </template>
    </p>

    <!-- Empty view -->
    <VcEmptyView
      v-if="!orders.length && !ordersLoading"
      :text="emptyTitle"
      :description="emptyDescription"
      :variant="hasSearchOrFilters ? 'search' : 'empty'"
      icon="orders"
    >
      <template #button>
        <VcButton
          v-if="hasSearchOrFilters"
          variant="outline"
          color="secondary"
          prepend-icon="reset"
          @click="resetFiltersWithKeyword()"
        >
          {{ $t("pages.account.orders.buttons.reset_search") }}
        </VcButton>

        <VcButton
          v-if="isNotOrderedSearch"
          :to="catalogSearchRoute"
          prepend-icon="search"
          data-test-id="orders-find-in-catalog-button"
        >
          {{ $t("pages.account.orders.buttons.find_in_catalog") }}
        </VcButton>

        <VcButton v-if="!hasSearchOrFilters && !!continue_shopping_link" :external-link="continue_shopping_link">
          {{ $t("pages.account.orders.buttons.no_orders") }}
        </VcButton>

        <VcButton v-else-if="!hasSearchOrFilters" to="/">
          {{ $t("pages.account.orders.buttons.no_orders") }}
        </VcButton>
      </template>
    </VcEmptyView>

    <template v-else>
      <OrdersSort
        v-if="isCardList"
        class="orders__sort"
        :columns="columns"
        :sort="sort"
        :disabled="ordersLoading"
        @sort="applySorting"
      />

      <VcWidget size="lg" seamless-below="xl">
        <template #default-container>
          <OrdersList
            :columns="columns"
            :loading="ordersLoading"
            :orders="orders"
            :sort="sort"
            :pages="pages"
            :page="page"
            :order-scope="orderScope"
            :keyword="appliedKeyword"
            :mobile="isTouchScreen"
            @sort="applySorting"
            @page-changed="changePage"
          />
        </template>
      </VcWidget>
    </template>
  </div>
</template>

<script setup lang="ts">
import { breakpointsTailwind, useMediaQuery } from "@vueuse/core";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { DEFAULT_SORT, STATUS_ORDERS_FACET_NAME } from "@/core/constants";
import { MODULE_XAPI_KEYS } from "@/core/constants/modules";
import { QueryParamName } from "@/core/enums";
import { Sort } from "@/core/types";
import { getKeywordText, toSearchPhrase } from "@/core/utilities";
import { ROUTES } from "@/router/routes/constants";
import { useOrdersListQuery } from "@/shared/account/composables/useOrdersListQuery";
import { facets, useUserOrders } from "@/shared/account/composables/useUserOrders";
import { getFilterExpression, useUserOrdersFilter } from "@/shared/account/composables/useUserOrdersFilter";
import { useBreakpoints } from "@/ui-kit/composables";
import { useOrderScope } from "../composables";
import OrdersDesktopFilters from "./orders/orders-desktop-filters.vue";
import OrdersFilterChips from "./orders/orders-filter-chips.vue";
import OrdersList from "./orders/orders-list.vue";
import OrdersMobileFilters from "./orders/orders-mobile-filters.vue";
import OrdersSort from "./orders/orders-sort.vue";
import type { OrdersFilterChipType, OrdersFilterDataType } from "../types";
import type { ISortInfo } from "@/core/types";
import type { OrdersListStateType } from "@/shared/account/composables/useOrdersListQuery";

interface IProps {
  initialKeyword?: string;
}

const props = defineProps<IProps>();

const { t, n } = useI18n();
const breakpoints = useBreakpoints(breakpointsTailwind);
const {
  loading: ordersLoading,
  orders,
  fetchOrders,
  sort,
  pages,
  page,
  keyword,
  totalCount,
} = useUserOrders({ withItems: true });
const { orderScope } = useOrderScope();

const { getModuleSettings } = useModuleSettings(MODULE_XAPI_KEYS.MODULE_ID);

const {
  appliedFilterData,
  isFilterEmpty,
  filterChipsItems,
  resetFilters,
  restoreFilters,
  removeFilterChipsItem,
  toggleStatusFilter,
  setFacetsLocalization,
} = useUserOrdersFilter();

const { continue_shopping_link } = getModuleSettings({
  [MODULE_XAPI_KEYS.CONTINUE_SHOPPING_LINK]: "continue_shopping_link",
});

const isMobile = breakpoints.smaller("sm");
// Below xl the list shows cards, without the sortable header.
const isCardList = breakpoints.smaller("xl");
const isTouchScreen = useMediaQuery("(hover: none)");

const columns = computed<VcTableColumnType[]>(() => [
  { id: "number", title: t("pages.account.orders.quick_list.order_label"), sortable: true },
  { id: "createdDate", title: t("pages.account.orders.date_label"), sortable: true, width: "10rem" },
  { id: "total", title: t("pages.account.orders.total_label"), sortable: true, align: "right", width: "10rem" },
  // The row prints without its actions, so their column does not print either.
  { id: "actions", width: "13rem", align: "right", classes: "print:hidden" },
]);

const {
  state: queryState,
  isListRoute,
  write: writeQuery,
  clear: clearQuery,
} = useOrdersListQuery(() => columns.value.filter((column) => column.sortable).map((column) => column.id));

// Statuses have their own chips above the list.
const otherFilterChipsItems = computed(() => filterChipsItems.value.filter((item) => item.fieldName !== "statuses"));

// An applied status the current results no longer count keeps its chip, so it can still be cleared.
const statusChips = computed<OrdersFilterChipType[]>(() => {
  const terms = facets.value?.find((facet) => facet.name === STATUS_ORDERS_FACET_NAME)?.items ?? [];
  const missingStatuses = appliedFilterData.value.statuses.filter(
    (status) => !terms.some((term) => term.term === status),
  );

  return [
    ...terms.map((term) => ({ value: term.term, label: term.label || term.term, count: term.count })),
    ...missingStatuses.map((status) => ({ value: status, label: status, count: 0 })),
  ];
});

const localKeyword = ref("");
// The search the orders on screen were found by; the typed keyword runs ahead of it while a search loads.
const appliedKeyword = ref("");
// The list state last asked for; the route query catches up with it after each write.
let shownState: OrdersListStateType | undefined;
let hasShownStateFailed = false;
const hasSearchOrFilters = computed<boolean>(() => !!keyword.value || !isFilterEmpty.value);

// Only a bare search can say the product was never ordered: with a filter on, the filter may be what hid the orders.
const isNotOrderedSearch = computed(() => !!appliedKeyword.value && isFilterEmpty.value);

const searchSummary = computed(() =>
  t(
    "pages.account.orders.quick_list.search_summary",
    { keyword: getKeywordText(appliedKeyword.value), n: n(totalCount.value) },
    totalCount.value,
  ),
);

const emptyTitle = computed(() => {
  if (isNotOrderedSearch.value) {
    return t("pages.account.orders.empty_states.not_ordered.title", { keyword: getKeywordText(appliedKeyword.value) });
  }

  return hasSearchOrFilters.value
    ? t("pages.account.orders.empty_states.no_results.title")
    : t("pages.account.orders.empty_states.no_data.title");
});

const emptyDescription = computed(() => {
  if (isNotOrderedSearch.value) {
    return t("pages.account.orders.empty_states.not_ordered.description");
  }

  return hasSearchOrFilters.value
    ? t("pages.account.orders.empty_states.no_results.description")
    : t("pages.account.orders.empty_states.no_data.description");
});

const catalogSearchRoute = computed(() => ({
  name: ROUTES.SEARCH.NAME,
  query: { [QueryParamName.SearchPhrase]: appliedKeyword.value },
}));

async function loadOrders() {
  await fetchOrders(orderScope.value, getFilterExpression(toSearchPhrase(keyword.value), appliedFilterData.value));
  appliedKeyword.value = keyword.value;
  setFacetsLocalization(facets.value);
}

// A forced show reloads an unchanged state, e.g. the same default list in the other scope.
async function showState(state: OrdersListStateType, isForced = false): Promise<void> {
  if (!isForced && !hasShownStateFailed && JSON.stringify(state) === JSON.stringify(shownState)) {
    return;
  }

  // The first show also replaces a draft left unapplied in the filters on an earlier visit.
  const isFirstShow = !shownState;
  shownState = state;
  hasShownStateFailed = false;

  if (keyword.value !== state.keyword) {
    keyword.value = state.keyword;
    localKeyword.value = state.keyword;
  }

  sort.value = Sort.fromString(state.sort);
  page.value = state.page;

  if (isFirstShow || !isSameFilter(appliedFilterData.value, state.filter)) {
    restoreFilters(state.filter);
  }

  try {
    await loadOrders();
  } catch (e) {
    // The same search may be retried after a failure; a late failure of an older one changes nothing.
    if (shownState === state) {
      hasShownStateFailed = true;
    }
    throw e;
  }
}

async function showWritten(patch: Partial<OrdersListStateType>, isForced = false): Promise<void> {
  await showState(writeQuery(patch), isForced);
}

function isSameFilter(a: OrdersFilterDataType, b: OrdersFilterDataType): boolean {
  return (
    JSON.stringify([a.statuses, a.customerNames ?? [], a.startDate, a.endDate]) ===
    JSON.stringify([b.statuses, b.customerNames ?? [], b.startDate, b.endDate])
  );
}

async function changePage(newPage: number) {
  window.scroll({ top: 0, behavior: "smooth" });
  await showWritten({ page: newPage });
}

async function applySorting(sortInfo: ISortInfo): Promise<void> {
  await showWritten({ sort: new Sort(sortInfo.column, sortInfo.direction).toString(), page: 1 });
}

async function applyKeyword() {
  await showWritten({ keyword: localKeyword.value.trim(), page: 1 });
}

async function resetKeyword() {
  localKeyword.value = "";

  if (keyword.value) {
    await applyKeyword();
  }
}

async function resetFiltersWithKeyword(patch: Partial<OrdersListStateType> = {}, isForced = false): Promise<void> {
  localKeyword.value = "";
  appliedKeyword.value = "";
  resetFilters();
  await showWritten({ keyword: "", filter: { ...appliedFilterData.value }, page: 1, ...patch }, isForced);
}

// The scope is changed from the account and mobile menus, not through the URL.
watch(orderScope, () => resetFiltersWithKeyword({ sort: DEFAULT_SORT.toString() }, true));

// Filters applied in the popovers and the chips go to the list and the URL.
watch(
  appliedFilterData,
  async (value) => {
    if (shownState && !isSameFilter(value, shownState.filter)) {
      await showWritten({ filter: { ...value }, page: 1 });
    }
  },
  { deep: true },
);

// The link changes under a mounted list too, e.g. from the Orders item of the account menu.
watch(queryState, async (state) => {
  if (isListRoute.value) {
    await showState(state);
  }
});

// A link may name a page past the end of the list.
watch(pages, async (value) => {
  if (value > 0 && page.value > value) {
    await showWritten({ page: value });
  }
});

onMounted(async () => {
  // A product search from the items view starts the list over with only that search.
  if (props.initialKeyword) {
    await resetFiltersWithKeyword({ keyword: props.initialKeyword, sort: DEFAULT_SORT.toString() });
    return;
  }

  // After Back, a reload or a shared link the list opens as the link holds it.
  await showState(queryState.value);
});

// The link holds the list only while the list is open: the items view shares the route and the order scope.
onBeforeUnmount(clearQuery);
</script>

<style lang="scss">
.orders {
  &__toolbar {
    @apply mb-4 flex flex-col gap-3;

    @media (width >= theme("screens.lg")) {
      @apply flex-row items-center;
    }
  }

  &__search-bar {
    @apply flex grow flex-row items-center gap-x-2;

    @media (width >= theme("screens.sm")) {
      @apply flex-row-reverse gap-x-5;
    }
  }

  &__search-input-wrapper {
    @apply flex grow gap-6;
  }

  &__search-input {
    @apply w-full;
  }

  &__view-switch {
    @apply shrink-0;

    @media (width >= theme("screens.lg")) {
      @apply order-first;
    }
  }

  // The applied filters and the reset continue the row of status chips.
  &__chips {
    @apply contents;
  }

  &__chip {
    @apply shrink-0;

    // On phones the row scrolls sideways: the applied filters lead it, so they are seen without scrolling.
    &--applied {
      @apply order-first;

      @media (width >= theme("screens.sm")) {
        @apply order-none;
      }
    }
  }

  &__sort {
    @apply mb-3 justify-end;
  }

  &__search-summary {
    @apply mb-3 text-sm text-neutral-700 empty:mb-0;

    // With no results the empty view says it on screen; the summary stays for screen readers.
    &--empty {
      @apply sr-only;
    }
  }
}
</style>
