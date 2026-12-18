<template>
  <div class="purchased-products">
    <div class="purchased-products__toolbar">
      <VcInput
        v-model="localKeyword"
        maxlength="64"
        clearable
        class="purchased-products__search"
        :placeholder="$t('pages.account.orders.by_item.search_placeholder')"
        :aria-label="$t('pages.account.orders.by_item.search_placeholder')"
        @keydown.enter="applyKeyword"
        @clear="resetKeyword"
      >
        <template #append>
          <VcButton
            :aria-label="$t('pages.account.orders.by_item.search_button')"
            icon="search"
            icon-size="1.25rem"
            @click="applyKeyword"
          />
        </template>
      </VcInput>

      <div v-if="canViewOrganizationOrders" class="purchased-products__scope-tabs">
        <VcTabSwitch
          :model-value="orderScope"
          value="organization"
          icon="case"
          :label="$t('common.buttons.all_orders')"
          @change="changeScope('organization')"
        />

        <VcTabSwitch
          :model-value="orderScope"
          value="private"
          icon="user"
          :label="$t('common.buttons.my_orders')"
          @change="changeScope('private')"
        />
      </div>
    </div>

    <fieldset class="purchased-products__filters">
      <legend class="purchased-products__filters-legend">{{ $t("pages.account.orders.by_item.filters_label") }}</legend>

      <VcChip
        v-for="filter in quickFilters"
        :key="filter.name"
        class="purchased-products__filter"
        clickable
        rounded
        :color="quickFilter === filter.name ? 'primary' : 'secondary'"
        :variant="quickFilter === filter.name ? 'solid' : 'outline'"
        :data-test-id="`purchased-products-filter-${filter.name}-chip`"
        @click="changeQuickFilter(filter.name)"
      >
        {{ $t(QUICK_FILTER_LABELS[filter.name]) }}

        <span class="purchased-products__filter-count">{{ $n(filter.count) }}</span>

        <span v-if="quickFilter === filter.name" class="purchased-products__filter-state">
          {{ $t("pages.account.orders.by_item.quick_filter_applied") }}
        </span>
      </VcChip>
    </fieldset>

    <VcAlert
      v-if="availabilityError"
      class="purchased-products__alert"
      color="danger"
      size="sm"
      variant="soft"
      icon
      role="alert"
    >
      {{ $t("pages.account.orders.reorder.load_error") }}
    </VcAlert>

    <VcEmptyView v-if="error" :text="$t('common.messages.something_went_wrong')" variant="empty" icon="orders" />

    <VcEmptyView
      v-else-if="!products.length && !loading"
      :text="
        hasSearch
          ? $t('pages.account.orders.by_item.empty.no_results')
          : $t('pages.account.orders.by_item.empty.no_data')
      "
      :description="hasSearch ? $t('pages.account.orders.by_item.empty.no_results_description') : undefined"
      :variant="hasSearch ? 'search' : 'empty'"
      icon="orders"
    >
      <template v-if="hasSearch" #button>
        <VcButton variant="outline" color="secondary" prepend-icon="reset" @click="resetSearch">
          {{ $t("pages.account.orders.buttons.reset_search") }}
        </VcButton>
      </template>
    </VcEmptyView>

    <VcWidget v-else size="lg">
      <template #default-container>
        <div class="purchased-products__list" :aria-busy="loading">
          <div class="purchased-products__select-all">
            <VcCheckbox
              :model-value="isAllSelected"
              :indeterminate="isPartlySelected"
              :disabled="!selectableIds.length || changing"
              test-id="purchased-products-select-all-checkbox"
              @change="selectAll"
            >
              {{ $t("pages.account.orders.by_item.select_all_page") }}
            </VcCheckbox>
          </div>

          <div class="purchased-products__head">
            <span />

            <div
              v-for="column in SORT_COLUMNS"
              :key="column.id"
              class="purchased-products__head-cell"
              :class="{ 'purchased-products__head-cell--end': column.id === 'price' }"
            >
              <VcButton
                size="xs"
                color="secondary"
                variant="ghost"
                :append-icon="getSortIcon(column.id)"
                :aria-label="getSortLabel(column)"
                :data-test-id="`purchased-products-sort-${column.id}-button`"
                @click="changeSort(column.id)"
              >
                {{ $t(column.label) }}
              </VcButton>
            </div>

            <span class="purchased-products__head-label">{{ $t("common.labels.quantity") }}</span>
          </div>

          <div class="purchased-products__rows">
            <PurchasedProductRow
              v-for="product in products"
              :key="product.productId"
              :product="product"
              :order-scope="orderScope"
              :line="linesById[product.productId]"
              :selected="selectedIds.includes(product.productId)"
              :disabled="changing"
              @select="select(product.productId, $event)"
              @reorder="reorder(product.productId)"
              @show-orders="showOrders(product)"
            />

            <VcLoaderOverlay :visible="loading" />
          </div>

          <div v-if="pages > 1" class="purchased-products__pagination">
            <VcPagination :page="page" :pages="pages" @update:page="changePage" />
          </div>
        </div>
      </template>
    </VcWidget>

    <PurchasedProductsSelection
      v-if="selectedLines.length"
      class="purchased-products__selection"
      :text="selectionText"
      :count="selectedLines.length"
      :total="selectionTotal"
      :loading="changing"
      @clear="selectedIds = []"
      @add="addSelected"
    />
  </div>
</template>

<script setup lang="ts">
import { useLocalStorage } from "@vueuse/core";
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useGetProductsPricesSumQuery } from "@/core/api/graphql/cart";
import { useGetProductsAvailabilityQuery } from "@/core/api/graphql/catalog";
import { SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT } from "@/core/api/graphql/consts";
import { useGetOrganizationPurchasedProductsQuery, useGetPurchasedProductsQuery } from "@/core/api/graphql/orders";
import { XApiPermissions } from "@/core/enums";
import { getReorderLines, toSearchPhraseKeyword } from "@/core/utilities";
import { useShortCart } from "@/shared/cart";
import { useReorderToCart } from "../composables/useReorderToCart";
import { useUser } from "../composables/useUser";
import PurchasedProductRow from "./purchased-products/purchased-product-row.vue";
import PurchasedProductsSelection from "./purchased-products/purchased-products-selection.vue";
import type { OrderScopeType } from "../types";
import type { PurchasedProductFragment } from "@/core/api/graphql/types";
import type { SortDirectionType } from "@/core/types";
import type { ReorderLineType } from "@/core/utilities";

interface IEmits {
  (event: "showOrders", keyword: string): void;
}

const emit = defineEmits<IEmits>();

const PAGE_SIZE = 10;
const QUICK_FILTERS = ["all", "reorderDue", "priceChanged", "lowStock"] as const;
const SORT_COLUMNS = [
  { id: "name", label: "pages.account.orders.by_item.item_label" },
  { id: "ordersCount", label: "pages.account.orders.by_item.ordered_label" },
  { id: "lastOrderedDate", label: "pages.account.orders.by_item.last_ordered" },
  { id: "price", label: "pages.account.orders.by_item.price_label" },
] as const;

type QuickFilterType = (typeof QUICK_FILTERS)[number];

const QUICK_FILTER_LABELS: Record<QuickFilterType, string> = {
  all: "pages.account.orders.by_item.quick_filters.all",
  reorderDue: "pages.account.orders.by_item.quick_filters.reorder_due",
  priceChanged: "pages.account.orders.by_item.quick_filters.price_changed",
  lowStock: "pages.account.orders.by_item.quick_filters.low_stock",
};
type SortColumnType = (typeof SORT_COLUMNS)[number]["id"];

const { t, n } = useI18n();
const { user, checkPermissions } = useUser();
const { addReorderLines, changing } = useReorderToCart("purchased-products");
const { cart } = useShortCart();

const canViewOrganizationOrders = computed(() => checkPermissions(XApiPermissions.CanViewOrganizationOrders));
// The same key as the orders view: the scope picked there applies here too.
const orderScope = useLocalStorage<OrderScopeType>(`order-scope-${user.value.id}`, "private");

const localKeyword = ref("");
const keyword = ref("");
const quickFilter = ref<QuickFilterType>("all");
const sort = ref<{ column: SortColumnType; direction: SortDirectionType }>({
  column: "lastOrderedDate",
  direction: "desc",
});
const page = ref(1);
const selectedIds = ref<string[]>([]);

const variables = computed(() => ({
  keyword: keyword.value || undefined,
  quickFilter: quickFilter.value,
  sort: `${sort.value.column}:${sort.value.direction}`,
  first: PAGE_SIZE,
  after: String((page.value - 1) * PAGE_SIZE),
}));

const privateQuery = useGetPurchasedProductsQuery(
  variables,
  () => orderScope.value === "private",
  SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT,
);
const organizationQuery = useGetOrganizationPurchasedProductsQuery(
  variables,
  () => orderScope.value === "organization" && canViewOrganizationOrders.value,
  SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT,
);

const connection = computed(() =>
  orderScope.value === "organization"
    ? organizationQuery.result.value?.organizationPurchasedProducts
    : privateQuery.result.value?.purchasedProducts,
);
const loading = computed(() => privateQuery.loading.value || organizationQuery.loading.value);
const error = computed(() =>
  orderScope.value === "organization" ? organizationQuery.error.value : privateQuery.error.value,
);

const products = computed<PurchasedProductFragment[]>(() => connection.value?.items ?? []);
const pages = computed(() => Math.ceil((connection.value?.totalCount ?? 0) / PAGE_SIZE));
const hasSearch = computed(() => !!keyword.value || quickFilter.value !== "all");

const quickFilters = computed(() =>
  QUICK_FILTERS.map((name) => ({
    name,
    count: connection.value?.quickFilters.find((filter) => filter.name === name)?.count ?? 0,
  })),
);

// Current limits, stock and options of the products on the page decide what Reorder adds.
const productIds = computed(() => products.value.map((product) => product.productId));
const {
  result: availabilityResult,
  loading: availabilityLoading,
  error: availabilityError,
} = useGetProductsAvailabilityQuery(productIds);

const linesById = computed<Record<string, ReorderLineType>>(() => {
  if (!availabilityResult.value || availabilityLoading.value) {
    return {};
  }

  const lastOrderLines = products.value.map((product) => ({
    id: product.productId,
    productId: product.productId,
    name: product.name ?? "",
    sku: product.sku ?? "",
    imageUrl: product.imageUrl ?? undefined,
    quantity: product.lastQuantity,
    showPlacedPrice: product.showLastPlacedPrice,
    placedPrice: product.lastPlacedPrice,
  }));

  return Object.fromEntries(
    getReorderLines(lastOrderLines, availabilityResult.value.products?.items ?? []).map((line) => [line.id, line]),
  );
});

const cartProductIds = computed(() => new Set(cart.value?.items.map((item) => item.productId)));
const selectableIds = computed(() =>
  productIds.value.filter(
    (id) => linesById.value[id] && !linesById.value[id].unavailableReason && !cartProductIds.value.has(id),
  ),
);
const selectedLines = computed(() =>
  selectedIds.value.map((id) => linesById.value[id]).filter((line): line is ReorderLineType => !!line),
);
const isAllSelected = computed(
  () => !!selectableIds.value.length && selectableIds.value.every((id) => selectedIds.value.includes(id)),
);
const isPartlySelected = computed(() => !!selectedIds.value.length && !isAllSelected.value);

const selectionText = computed(() => {
  const units = selectedLines.value.reduce((sum, line) => sum + line.quantity, 0);

  return t("pages.account.orders.quick_list.items_and_units", {
    items: t("pages.account.orders.by_item.selected", { n: n(selectedLines.value.length) }, selectedLines.value.length),
    units: t("pages.account.orders.quick_list.units", { n: n(units) }, units),
  });
});

const { result: pricesSumResult, error: pricesSumError } = useGetProductsPricesSumQuery(() =>
  selectedLines.value.map((line) => ({ productId: line.productId, quantity: line.quantity })),
);
const selectionTotal = computed(() => {
  const pricesSum = pricesSumResult.value?.productsPricesSum;
  const pricedIds = new Set(pricesSum?.items.map((item) => item.productId));
  const isSelectionPriced =
    !pricesSumError.value &&
    pricedIds.size === selectedLines.value.length &&
    selectedLines.value.every((line) => pricedIds.has(line.productId));

  return isSelectionPriced ? pricesSum?.total : undefined;
});

function getSortIcon(columnId: SortColumnType): string | undefined {
  if (sort.value.column !== columnId) {
    return undefined;
  }

  return sort.value.direction === "asc" ? "chevron-up" : "chevron-down";
}

function getSortLabel(column: (typeof SORT_COLUMNS)[number]): string | undefined {
  if (sort.value.column !== column.id) {
    return undefined;
  }

  return t(
    sort.value.direction === "asc"
      ? "pages.account.orders.quick_list.sorted_ascending"
      : "pages.account.orders.quick_list.sorted_descending",
    { column: t(column.label) },
  );
}

function changeSort(column: SortColumnType): void {
  // Names read best A to Z; counts and prices from the highest.
  const firstDirection: SortDirectionType = column === "name" ? "asc" : "desc";
  const flippedDirection: SortDirectionType = sort.value.direction === "asc" ? "desc" : "asc";

  sort.value = { column, direction: sort.value.column === column ? flippedDirection : firstDirection };
  page.value = 1;
}

function changeQuickFilter(name: QuickFilterType): void {
  quickFilter.value = name;
  page.value = 1;
}

function changeScope(scope: OrderScopeType): void {
  orderScope.value = scope;
  page.value = 1;
}

function changePage(newPage: number): void {
  page.value = newPage;
  window.scroll({ top: 0, behavior: "smooth" });
}

function applyKeyword(): void {
  keyword.value = localKeyword.value.trim();
  page.value = 1;
}

function resetKeyword(): void {
  localKeyword.value = "";
  applyKeyword();
}

function resetSearch(): void {
  quickFilter.value = "all";
  resetKeyword();
}

function showOrders(product: PurchasedProductFragment): void {
  const term = product.sku || product.name;

  emit("showOrders", term ? toSearchPhraseKeyword(term) : "");
}

function select(id: string, value: boolean): void {
  selectedIds.value = value ? [...selectedIds.value, id] : selectedIds.value.filter((itemId) => itemId !== id);
}

function selectAll(value: boolean): void {
  selectedIds.value = value ? [...selectableIds.value] : [];
}

async function reorder(productId: string): Promise<void> {
  const line = linesById.value[productId];

  if (line) {
    await addReorderLines([line], (count) => t("pages.account.orders.by_item.added", count));
  }
}

async function addSelected(): Promise<void> {
  const isAdded = await addReorderLines(selectedLines.value, (count) => t("pages.account.orders.by_item.added", count));

  if (isAdded) {
    selectedIds.value = [];
  }
}

// A selection is of the products on screen: a new page, search or filter starts it again.
watch([variables, orderScope], () => {
  selectedIds.value = [];
});

watch(cartProductIds, (ids) => {
  if (selectedIds.value.some((id) => ids.has(id))) {
    selectedIds.value = selectedIds.value.filter((id) => !ids.has(id));
  }
});

onMounted(() => {
  if (!canViewOrganizationOrders.value) {
    orderScope.value = "private";
  }
});
</script>

<style lang="scss">
.purchased-products {
  &__toolbar {
    @apply mb-4 flex flex-col gap-3;

    @media (width >= theme("screens.lg")) {
      @apply flex-row items-center;
    }
  }

  &__alert {
    @apply mb-4;
  }

  &__search {
    @apply w-full min-w-0;

    @media (width >= theme("screens.lg")) {
      @apply w-auto flex-1;
    }
  }

  &__scope-tabs {
    @apply flex w-full shrink-0 gap-2;

    > * {
      @apply flex-1;
    }

    @media (width >= theme("screens.sm")) {
      @apply w-auto;

      > * {
        @apply flex-none;
      }
    }

    @media (width >= theme("screens.lg")) {
      @apply order-first;
    }
  }

  // Chips scroll sideways on phones instead of widening the page; a fieldset is as wide as its content unless min-w-0 lets it shrink.
  &__filters {
    @apply -mx-4 mb-4 flex min-w-0 gap-2 overflow-x-auto px-4 py-1;

    @media (width >= theme("screens.sm")) {
      @apply mx-0 flex-wrap overflow-visible px-0;
    }
  }

  // The chips name their group for screen readers only.
  &__filters-legend {
    @apply sr-only;
  }

  &__filter {
    @apply shrink-0;
  }

  &__filter-count {
    @apply ms-1 font-bold;
  }

  // The chip colour alone shows the applied filter; screen readers get it as text.
  &__filter-state {
    @apply sr-only;
  }

  &__list {
    // The header and each row are separate grids, so every track but the item is fixed to keep them aligned.
    --purchased-products-columns: 1.25rem minmax(0, 1fr) 8rem 8.5rem 9rem 12rem;

    @apply @container;
  }

  &__select-all {
    @apply border-b border-neutral-200 px-4 py-3;

    @container (width >= theme("containers.3xl")) {
      @apply px-5;
    }
  }

  &__head {
    @apply hidden grid-cols-[--purchased-products-columns] border-b border-neutral-200 px-5 py-2;

    @container (width >= theme("containers.3xl")) {
      @apply grid items-center gap-x-5;
    }
  }

  &__head-cell {
    @apply flex min-w-0;

    &--end {
      @apply justify-end;
    }
  }

  &__head-label {
    @apply px-2 text-xs font-bold text-neutral-700;
  }

  &__rows {
    @apply relative min-h-24;
  }

  &__pagination {
    @apply px-4 py-6;

    @media (width >= theme("screens.md")) {
      @apply px-5 pb-5;
    }
  }
}
</style>
