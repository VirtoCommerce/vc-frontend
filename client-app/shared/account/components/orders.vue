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

      <div v-if="canViewOrganizationOrders" class="orders__scope-tabs">
        <VcTabSwitch
          :model-value="orderScope"
          value="organization"
          icon="case"
          :label="$t('common.buttons.all_orders')"
          @change="setOrderScope('organization')"
        />

        <VcTabSwitch
          :model-value="orderScope"
          value="private"
          icon="user"
          :label="$t('common.buttons.my_orders')"
          @change="setOrderScope('private')"
        />
      </div>

      <div v-if="$slots['view-switch']" class="orders__view-switch">
        <slot name="view-switch" />
      </div>
    </div>

    <OrderStatusChips
      v-if="statusTerms.length"
      :terms="statusTerms"
      :selected="appliedFilterData.statuses"
      :disabled="ordersLoading"
      @toggle="toggleStatusFilter"
    />

    <!-- Filters chips -->
    <div v-if="otherFilterChipsItems.length" class="orders__chips">
      <template v-for="item in otherFilterChipsItems" :key="item.value">
        <VcChip color="secondary" closable @close="removeFilterChipsItem(item)">
          {{ item.label }}
        </VcChip>
      </template>

      <VcChip color="secondary" variant="outline" clickable @click="resetFilters">
        <span>{{ $t("common.buttons.reset_filters") }}</span>

        <VcIcon name="reset" />
      </VcChip>
    </div>

    <p class="orders__search-summary" :class="{ 'orders__search-summary--empty': !orders.length }" aria-live="polite">
      <template v-if="appliedKeyword && !ordersLoading">
        {{ $t("pages.account.orders.quick_list.search_summary", { keyword: appliedKeyword }, totalCount) }}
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
          @click="resetFiltersWithKeyword"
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
      <VcWidget size="lg">
        <template #default-container>
          <OrdersList
            :loading="ordersLoading"
            :orders="orders"
            :sort="sort"
            :pages="pages"
            :page="page"
            :order-scope="orderScope"
            :keyword="appliedKeyword"
            :mobile="isMobile"
            @sort="applySorting"
            @page-changed="changePage"
          />
        </template>
      </VcWidget>
    </template>
  </div>
</template>

<script setup lang="ts">
import { breakpointsTailwind, useBreakpoints } from "@vueuse/core";
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { usePageHead } from "@/core/composables/usePageHead";
import { STATUS_ORDERS_FACET_NAME } from "@/core/constants";
import { MODULE_XAPI_KEYS } from "@/core/constants/modules";
import { QueryParamName, SortDirection } from "@/core/enums";
import { Sort } from "@/core/types";
import { ROUTES } from "@/router/routes/constants";
import { facets, useUserOrders } from "@/shared/account/composables/useUserOrders";
import { getFilterExpression, useUserOrdersFilter } from "@/shared/account/composables/useUserOrdersFilter";
import { useOrderScope } from "../composables/useOrderScope";
import OrderStatusChips from "./orders/order-status-chips.vue";
import OrdersDesktopFilters from "./orders/orders-desktop-filters.vue";
import OrdersList from "./orders/orders-list.vue";
import OrdersMobileFilters from "./orders/orders-mobile-filters.vue";
import type { ISortInfo } from "@/core/types";

interface IProps {
  /** A search to open the orders with, for example the SKU of a product picked in the items view. */
  initialKeyword?: string;
}

const props = defineProps<IProps>();

const { t } = useI18n();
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
const { orderScope, canViewOrganizationOrders, setOrderScope } = useOrderScope();

const { getModuleSettings } = useModuleSettings(MODULE_XAPI_KEYS.MODULE_ID);

usePageHead({ title: t("pages.account.orders.meta.title") });

const {
  appliedFilterData,
  isFilterEmpty,
  filterChipsItems,
  resetFilters,
  removeFilterChipsItem,
  toggleStatusFilter,
  setFacetsLocalization,
} = useUserOrdersFilter();

const { continue_shopping_link } = getModuleSettings({
  [MODULE_XAPI_KEYS.CONTINUE_SHOPPING_LINK]: "continue_shopping_link",
});

const isMobile = breakpoints.smaller("sm");

const statusTerms = computed(() => facets.value?.find((facet) => facet.name === STATUS_ORDERS_FACET_NAME)?.items ?? []);

// Statuses have their own chips above the list.
const otherFilterChipsItems = computed(() => filterChipsItems.value.filter((item) => item.fieldName !== "statuses"));

const localKeyword = ref("");
// The keyword of the orders on screen: a new search sets it once its orders are back; a reset clears it at once.
const appliedKeyword = ref("");
const hasSearchOrFilters = computed<boolean>(() => !!keyword.value || !isFilterEmpty.value);

// Only a bare search can say the product was never ordered: with a filter on, the filter may be what hid the orders.
const isNotOrderedSearch = computed(() => !!appliedKeyword.value && isFilterEmpty.value);

const emptyTitle = computed(() => {
  if (isNotOrderedSearch.value) {
    return t("pages.account.orders.empty_states.not_ordered.title", { keyword: appliedKeyword.value });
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

async function changePage(newPage: number) {
  page.value = newPage;
  window.scroll({ top: 0, behavior: "smooth" });
  await fetchOrders(orderScope.value, getFilterExpression(keyword.value, appliedFilterData.value));
  setFacetsLocalization(facets.value);
}

async function applySorting(sortInfo: ISortInfo): Promise<void> {
  sort.value = new Sort(sortInfo.column, sortInfo.direction);
  page.value = 1;
  await fetchOrders(orderScope.value, getFilterExpression(keyword.value, appliedFilterData.value));
  setFacetsLocalization(facets.value);
}

async function applyKeyword() {
  keyword.value = localKeyword.value.trim();
  page.value = 1;
  await fetchOrders(orderScope.value, getFilterExpression(keyword.value, appliedFilterData.value));
  appliedKeyword.value = keyword.value;
  setFacetsLocalization(facets.value);
}

async function resetKeyword() {
  localKeyword.value = "";

  if (keyword.value) {
    await applyKeyword();
  }
}

function resetFiltersWithKeyword() {
  localKeyword.value = "";
  keyword.value = "";
  appliedKeyword.value = "";
  page.value = 1;
  resetFilters();
}

// The scope also changes from the account menu, so the page follows the value, not a click of its own.
watch(orderScope, () => {
  sort.value = new Sort("createdDate", SortDirection.Descending);

  resetFiltersWithKeyword();
});

onMounted(() => {
  if (props.initialKeyword) {
    localKeyword.value = props.initialKeyword;
    keyword.value = props.initialKeyword;
    appliedKeyword.value = props.initialKeyword;
  }

  resetFilters();
});

watch(
  appliedFilterData,
  async () => {
    page.value = 1;

    await fetchOrders(orderScope.value, getFilterExpression(keyword.value, appliedFilterData.value));
    setFacetsLocalization(facets.value);
  },
  { deep: true },
);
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

  &__scope-tabs {
    @apply flex w-full gap-2;

    > * {
      @apply flex-1;
    }

    @media (width >= theme("screens.sm")) {
      @apply w-auto;

      > * {
        @apply flex-none;
      }
    }

    @media (width >= theme("screens.md")) {
      @apply hidden;
    }
  }

  &__view-switch {
    @apply shrink-0;

    @media (width >= theme("screens.lg")) {
      @apply order-first;
    }
  }

  &__chips {
    @apply hidden;

    @media (width >= theme("screens.lg")) {
      @apply flex flex-wrap mb-4 gap-x-3 gap-y-2;
    }
  }

  &__search-summary {
    @apply mb-3 text-sm text-neutral-700 empty:hidden;

    // With no results the empty view says it on screen; the summary stays for screen readers.
    &--empty {
      @apply sr-only;
    }
  }
}
</style>
