<template>
  <tr class="orders-list-row" :class="{ 'orders-list-row--expanded': expanded }" @click="openOrder">
    <td class="orders-list-row__cell">
      <div class="orders-list-row__lead">
        <VcTooltip
          class="orders-list-row__summary"
          placement="bottom-start"
          width="24rem"
          :disabled="mobile || expanded"
          enable-teleport
        >
          <template #trigger>
            <div class="orders-list-row__summary-content">
              <span class="orders-list-row__number">
                <VcLink
                  :id="titleId"
                  :to="orderRoute"
                  :target="linkTarget"
                  :rel="linkRel"
                  :data-test-id="`order-${order.number}-link`"
                >
                  {{ order.number }}
                </VcLink>
              </span>

              <span v-if="details" class="orders-list-row__details">{{ details }}</span>

              <div v-if="sortedItems.length || matchedItems.length" class="orders-list-row__items">
                <OrderItemsSummary :items="sortedItems" :matched-items="matchedItems" :keyword="keyword" />
              </div>
            </div>
          </template>

          <template #content>
            <div class="orders-list-row__quick-view">
              <span class="orders-list-row__quick-view-title">{{ itemsAndUnits }}</span>

              <OrderLinesPreview :items="quickViewItems" compact />

              <span v-if="hiddenQuickViewItems.length" class="orders-list-row__quick-view-more">
                {{ hiddenItemsAndUnits }}
              </span>
            </div>
          </template>
        </VcTooltip>

        <OrderThumbnails v-if="sortedItems.length" class="orders-list-row__thumbnails" :items="sortedItems" />
      </div>
    </td>

    <td class="orders-list-row__cell">
      <div class="orders-list-row__order">
        <span class="orders-list-row__date">{{ $d(order.createdDate, "short") }}</span>

        <OrderStatus :status="order.status" :display-value="order.statusDisplayValue" />
      </div>
    </td>

    <td class="orders-list-row__cell">
      <div class="orders-list-row__total">
        <span v-for="total in totals" :key="total.currency.code" class="orders-list-row__sum">
          <VcPriceDisplay :value="total" />
        </span>

        <span v-if="units" class="orders-list-row__units">
          {{ unitsLabel }}
        </span>
      </div>
    </td>

    <td class="orders-list-row__cell orders-list-row__cell--actions">
      <div v-if="sortedItems.length" class="orders-list-row__actions">
        <VcButton
          class="orders-list-row__reorder"
          size="sm"
          min-width="8rem"
          color="secondary"
          variant="outline"
          :aria-describedby="titleId"
          :data-test-id="`order-${order.number}-reorder-button`"
          @click="openReorder($event)"
        >
          {{ $t("pages.account.orders.reorder.button") }}
        </VcButton>

        <VcButton
          size="sm"
          color="secondary"
          variant="ghost"
          :icon="toggleIcon"
          :aria-label="itemsLabel"
          :aria-expanded="expanded"
          :aria-controls="expanded ? linesId : undefined"
          :aria-describedby="titleId"
          :data-test-id="`order-${order.number}-items-icon-button`"
          @click="expanded = !expanded"
        />
      </div>
    </td>
  </tr>

  <tr v-if="expanded" :id="linesId" class="orders-list-row__lines-row">
    <td class="orders-list-row__lines-cell" :colspan="TABLE_COLUMNS_COUNT">
      <OrderLinesPreview :items="sortedItems" :keyword="keyword" />
    </td>
  </tr>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { toCSV } from "@/core/utilities";
import { useComponentId } from "@/ui-kit/composables";
import { getLinkRel } from "@/ui-kit/utilities";
import { useOrderNavigation } from "../../composables/useOrderNavigation";
import { useOrdersListItem } from "../../composables/useOrdersListItem";
import { sumUnits } from "../../utils";
import OrderStatus from "../order-status.vue";
import OrderItemsSummary from "./order-items-summary.vue";
import OrderLinesPreview from "./order-lines-preview.vue";
import OrderThumbnails from "./order-thumbnails.vue";
import type { OrderScopeType } from "../../types";
import type { CustomerOrderType } from "@/core/api/graphql/types";

interface IProps {
  order: CustomerOrderType;
  orderScope: OrderScopeType;
  keyword?: string;
  /** True on touch screens: they have no hover to open the quick view. */
  mobile?: boolean;
}

const props = defineProps<IProps>();

// More lines would not fit above or below the row on a 720px high screen; the tooltip closes on mouse leave, so it cannot be scrolled.
const MAX_QUICK_VIEW_ITEMS = 4;
const TABLE_COLUMNS_COUNT = 4;
const INTERACTIVE_SELECTOR = "a, button, input, label, [role='button']";

const { t, n } = useI18n();
const { goToOrderDetails } = useOrderNavigation();
const {
  matchedItems,
  sortedItems,
  units,
  unitsLabel,
  itemsLabel,
  totals,
  buyerName,
  purchaseOrder,
  invoice,
  orderRoute,
  linkTarget,
  openReorder,
} = useOrdersListItem(
  () => props.order,
  () => props.orderScope,
);

const titleId = useComponentId("orders-list-row-title");
const linesId = useComponentId("orders-list-row-lines");

const expanded = ref(false);

const quickViewItems = computed(() => sortedItems.value.slice(0, MAX_QUICK_VIEW_ITEMS));
const hiddenQuickViewItems = computed(() => sortedItems.value.slice(MAX_QUICK_VIEW_ITEMS));

const toggleIcon = computed(() => (expanded.value ? "chevron-up" : "chevron-down"));
const linkRel = computed(() => getLinkRel(linkTarget.value));

const itemsAndUnits = computed(() =>
  t("pages.account.orders.quick_list.items_and_units", { items: itemsLabel.value, units: unitsLabel.value }),
);

const hiddenItemsAndUnits = computed(() => {
  const count = hiddenQuickViewItems.value.length;
  const hiddenUnits = sumUnits(hiddenQuickViewItems.value);

  return t("pages.account.orders.quick_list.more_items_and_units", {
    items: t("pages.account.orders.quick_list.more_items", { n: n(count) }, count),
    units: t("pages.account.orders.quick_list.units", { n: n(hiddenUnits) }, hiddenUnits),
  });
});

const details = computed(() =>
  toCSV([buyerName.value, purchaseOrder.value, invoice.value], t("pages.account.orders.quick_list.details_separator")),
);

// The whole row opens the order, as the orders table does; its own controls and a text selection keep their click.
// The event path, not the target: a control's own handler may re-render it (the chevron swaps its icon) before the
// click reaches the row, and the detached target no longer has the control as an ancestor.
function openOrder(event: MouseEvent): void {
  const path = event.composedPath();
  const isInteractive = path
    .slice(0, path.indexOf(event.currentTarget as EventTarget))
    .some((node) => node instanceof Element && node.matches(INTERACTIVE_SELECTOR));

  if (isInteractive || globalThis.getSelection()?.toString()) {
    return;
  }

  goToOrderDetails(props.order);
}
</script>

<style lang="scss">
.orders-list-row {
  @apply cursor-pointer border-b border-neutral-200;

  &--expanded {
    @apply border-b-0;
  }

  &:last-child {
    @apply border-b-0;
  }

  &__cell {
    @apply px-4 py-3;

    &--actions {
      @media print {
        @apply hidden;
      }
    }
  }

  &__lead {
    @apply flex min-w-0 flex-col gap-2.5;

    @media (width >= theme("screens.xl")) {
      @apply flex-row items-center gap-5;
    }
  }

  &__summary {
    @apply min-w-0 grow;
  }

  &__summary-content {
    @apply flex min-w-0 flex-col gap-1;
  }

  &__number {
    @apply truncate text-base font-bold;
  }

  &__details {
    @apply truncate text-xs text-neutral-600;
  }

  &__items {
    @apply text-sm text-neutral-700;
  }

  &__quick-view {
    @apply flex flex-col py-1;
  }

  &__quick-view-more {
    @apply pt-1.5;
  }

  &__quick-view-title {
    @apply pb-1.5 font-bold;
  }

  &__thumbnails {
    @apply shrink-0;

    @media (width < theme("screens.2xl")) {
      @apply hidden;
    }
  }

  &__order {
    @apply flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1;

    @media (width >= theme("screens.xl")) {
      @apply flex-col items-start;
    }
  }

  &__date {
    @apply text-sm text-neutral-600;
  }

  &__total {
    @apply flex min-w-0 flex-col items-end text-end;
  }

  &__sum {
    @apply max-w-full break-words text-base font-bold;
  }

  &__units {
    @apply text-sm text-neutral-600;
  }

  &__actions {
    @apply flex items-center justify-end gap-2;
  }

  &__reorder {
    @apply shrink-0;
  }

  &__lines-row {
    @apply border-b border-neutral-200;

    &:last-child {
      @apply border-b-0;
    }
  }

  &__lines-cell {
    @apply px-4 pb-4;
  }
}
</style>
