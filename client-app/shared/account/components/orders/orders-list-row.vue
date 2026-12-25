<template>
  <component
    :is="card ? 'article' : 'tr'"
    class="orders-list-row"
    :class="{ 'orders-list-row--card': card, 'orders-list-row--expanded': expanded }"
    :aria-labelledby="card ? titleId : undefined"
    @click="openOrder"
  >
    <component :is="cellTag" class="orders-list-row__cell orders-list-row__cell--lead">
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

              <span v-if="matchedItems.length" class="orders-list-row__items">
                {{ $t("pages.account.orders.quick_list.contains") }}

                <template v-for="(item, index) in matchedItems" :key="item.id">
                  <template v-if="index">{{ listSeparator }}</template>

                  <VcBadge
                    v-if="item.isGift"
                    class="orders-list-row__gift"
                    color="secondary"
                    variant="soft"
                    size="sm"
                    rounded
                  >
                    {{ $t("shared.checkout.accepted_gifts.gift_label") }}
                  </VcBadge>

                  <template v-if="isFoundBySku(item)">
                    <OrderHighlightedText :text="item.sku" :keyword="keyword" />{{
                      $t("pages.account.orders.quick_list.details_separator")
                    }}
                  </template>

                  <OrderHighlightedText :text="item.name" :keyword="keyword" />
                  {{ $t("pages.account.orders.quick_list.quantity", { quantity: $n(item.quantity) }) }}
                </template>
              </span>

              <span v-else-if="items.length" class="orders-list-row__items">
                {{ $t("pages.account.orders.quick_list.items_summary", { names: itemNames }, items.length) }}
              </span>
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

        <OrderThumbnails v-if="items.length" class="orders-list-row__thumbnails" :items="sortedItems" />
      </div>
    </component>

    <component :is="cellTag" class="orders-list-row__cell orders-list-row__cell--order">
      <div class="orders-list-row__order">
        <span class="orders-list-row__date">{{ $d(order.createdDate, "short") }}</span>

        <OrderStatus :status="order.status" :display-value="order.statusDisplayValue" />
      </div>
    </component>

    <component :is="cellTag" class="orders-list-row__cell orders-list-row__cell--total">
      <div class="orders-list-row__total">
        <span v-for="total in totals" :key="total.currency.code" class="orders-list-row__sum">
          <VcPriceDisplay :value="total" />
        </span>

        <span v-if="units" class="orders-list-row__units">
          {{ $t("pages.account.orders.quick_list.units", { n: $n(units) }, units) }}
        </span>
      </div>
    </component>

    <component :is="cellTag" v-if="items.length || !card" class="orders-list-row__cell orders-list-row__cell--actions">
      <div v-if="items.length" class="orders-list-row__actions">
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
          v-if="card"
          size="sm"
          color="secondary"
          variant="ghost"
          :append-icon="toggleIcon"
          :aria-expanded="expanded"
          :aria-controls="expanded ? linesId : undefined"
          :aria-describedby="titleId"
          :data-test-id="`order-${order.number}-items-button`"
          @click="expanded = !expanded"
        >
          {{ itemsLabel }}
        </VcButton>

        <VcButton
          v-else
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
    </component>

    <div v-if="card && expanded" :id="linesId" ref="lines" class="orders-list-row__lines">
      <OrderLinesPreview :items="sortedItems" />
    </div>
  </component>

  <tr v-if="!card && expanded" :id="linesId" class="orders-list-row__lines-row">
    <td class="orders-list-row__lines-cell" :colspan="TABLE_COLUMNS_COUNT">
      <OrderLinesPreview :items="sortedItems" />
    </td>
  </tr>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { useBrowserTarget } from "@/core/composables";
import { BrowserTargetType } from "@/core/enums";
import { getDisplayTotals, hasEveryKeywordWord, splitTextByKeyword } from "@/core/utilities";
import { ROUTES } from "@/router/routes/constants";
import { useModal } from "@/shared/modal";
import { useComponentId } from "@/ui-kit/composables";
import { useOrderNavigation } from "../../composables/useOrderNavigation";
import OrderStatus from "../order-status.vue";
import OrderHighlightedText from "./order-highlighted-text.vue";
import OrderLinesPreview from "./order-lines-preview.vue";
import OrderReorderModal from "./order-reorder-modal.vue";
import OrderThumbnails from "./order-thumbnails.vue";
import type { OrderScopeType } from "../../types";
import type { CustomerOrderType, OrderLineItemType } from "@/core/api/graphql/types";

interface IProps {
  order: CustomerOrderType;
  orderScope: OrderScopeType;
  keyword?: string;
  /** Also true on touch screens: they have no hover to open the quick view. */
  mobile?: boolean;
  /** Renders a card for VcTable's mobile view instead of table rows. */
  card?: boolean;
}

const props = defineProps<IProps>();

// More lines would not fit above or below the row on a 720px high screen; the tooltip closes on mouse leave, so it cannot be scrolled.
const MAX_QUICK_VIEW_ITEMS = 4;
const TABLE_COLUMNS_COUNT = 4;
const INTERACTIVE_SELECTOR = "a, button, input, label, [role='button']";

const { t, n } = useI18n();
const { browserTarget } = useBrowserTarget();
const { openModal } = useModal();
const { goToOrderDetails } = useOrderNavigation();

const titleId = useComponentId("orders-list-row-title");
const linesId = useComponentId("orders-list-row-lines");
const linesElement = useTemplateRef<HTMLElement>("lines");

const expanded = ref(false);

const cellTag = computed(() => (props.card ? "div" : "td"));

// Gifts are not what the customer ordered: order details lists them apart and reorder leaves them out.
const items = computed(() => (props.order.items ?? []).filter((item) => !item.isGift));
const matchedIds = computed(() => props.order.matchedLineItemIds ?? []);
const matchedOrderedItems = computed(() => items.value.filter((item) => matchedIds.value.includes(item.id)));
// A gift is named here all the same: without it the row would not show why the search found the order.
const matchedItems = computed(() => [
  ...matchedOrderedItems.value,
  ...(props.order.items ?? []).filter((item) => item.isGift && matchedIds.value.includes(item.id)),
]);
const sortedItems = computed(() => [
  ...matchedOrderedItems.value,
  ...items.value.filter((item) => !matchedIds.value.includes(item.id)),
]);
const quickViewItems = computed(() => sortedItems.value.slice(0, MAX_QUICK_VIEW_ITEMS));
const hiddenQuickViewItems = computed(() => sortedItems.value.slice(MAX_QUICK_VIEW_ITEMS));

const listSeparator = computed(() => t("pages.account.orders.quick_list.list_separator"));
const itemNames = computed(() => sortedItems.value.map((item) => item.name).join(listSeparator.value));
const itemsLabel = computed(() =>
  t("pages.account.orders.quick_list.items", { n: n(items.value.length) }, items.value.length),
);
const toggleIcon = computed(() => (expanded.value ? "chevron-up" : "chevron-down"));
const units = computed(() => sumUnits(items.value));
const totals = computed(() => getDisplayTotals(props.order));

const itemsAndUnits = computed(() =>
  t("pages.account.orders.quick_list.items_and_units", {
    items: itemsLabel.value,
    units: t("pages.account.orders.quick_list.units", { n: n(units.value) }, units.value),
  }),
);

const hiddenItemsAndUnits = computed(() => {
  const count = hiddenQuickViewItems.value.length;
  const hiddenUnits = sumUnits(hiddenQuickViewItems.value);

  return t("pages.account.orders.quick_list.more_items_and_units", {
    items: t("pages.account.orders.quick_list.more_items", { n: n(count) }, count),
    units: t("pages.account.orders.quick_list.units", { n: n(hiddenUnits) }, hiddenUnits),
  });
});

// All orders names the buyer where My orders names the PO, as the orders table does.
const details = computed(() => {
  const invoiceNumber = props.order.inPayments?.[0]?.number;
  const parts = [
    props.orderScope === "organization" ? props.order.customerName : undefined,
    props.orderScope === "private" && props.order.purchaseOrderNumber
      ? t("pages.account.orders.quick_list.purchase_order", { number: props.order.purchaseOrderNumber })
      : undefined,
    invoiceNumber ? t("pages.account.orders.quick_list.invoice", { number: invoiceNumber }) : undefined,
  ];

  return parts.filter(Boolean).join(t("pages.account.orders.quick_list.details_separator"));
});

const orderRoute = computed(() => ({ name: ROUTES.ORDER_DETAILS.NAME, params: { orderId: props.order.id } }));
const linkTarget = computed(() => (browserTarget.value === BrowserTargetType.BLANK ? "_blank" : undefined));
const linkRel = computed(() => (browserTarget.value === BrowserTargetType.BLANK ? "noopener noreferrer" : undefined));

function sumUnits(lines: OrderLineItemType[]): number {
  return lines.reduce((sum, item) => sum + item.quantity, 0);
}

function isFoundBySku(item: OrderLineItemType): boolean {
  const keyword = props.keyword ?? "";

  return (
    !hasEveryKeywordWord(item.name, keyword) && splitTextByKeyword(item.sku, keyword).some((segment) => segment.matched)
  );
}

function openReorder(event: MouseEvent): void {
  openModal({
    component: OrderReorderModal,
    props: { order: props.order },
    triggerElement: event.currentTarget as HTMLElement,
  });
}

// The whole row opens the order, as the orders table does; its own controls and a text selection keep their click.
// The event path, not the target: a control's own handler may re-render it (the chevron swaps its icon) before the
// click reaches the row, and the detached target no longer has the control as an ancestor.
function openOrder(event: MouseEvent): void {
  const path = event.composedPath();
  const isInteractive = path
    .slice(0, path.indexOf(event.currentTarget as EventTarget))
    .some((node) => node instanceof Element && node.matches(INTERACTIVE_SELECTOR));
  // A card's opened lines are content of their own, as the desktop lines row is: a click there stays there.
  const isInLines = !!linesElement.value && path.includes(linesElement.value);

  if (isInteractive || isInLines || globalThis.getSelection()?.toString()) {
    return;
  }

  goToOrderDetails(props.order);
}
</script>

<style lang="scss">
.orders-list-row {
  $card: "";

  @apply cursor-pointer border-b border-neutral-200;

  &--card {
    $card: &;

    @apply grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 gap-y-3 p-4;

    grid-template-areas:
      "lead  lead"
      "order total";
  }

  &--expanded:not(#{$card}) {
    @apply border-b-0;
  }

  &:last-child {
    @apply border-b-0;
  }

  &__cell {
    @apply px-4 py-3;

    #{$card} & {
      @apply p-0;
    }

    &--lead {
      #{$card} & {
        grid-area: lead;
      }
    }

    &--order {
      #{$card} & {
        grid-area: order;
      }
    }

    &--total {
      #{$card} & {
        grid-area: total;
      }
    }

    &--actions {
      #{$card} & {
        @apply col-span-full border-t border-neutral-200 pt-2;
      }

      @media print {
        @apply hidden;
      }
    }
  }

  &__lead {
    @apply flex min-w-0 flex-col gap-2.5;

    #{$card} & {
      @apply flex-col;
    }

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
    @apply line-clamp-1 text-sm text-neutral-700;
  }

  &__gift {
    @apply me-1;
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

    #{$card} & {
      @apply flex;
    }

    @media (width < theme("screens.2xl")) {
      @apply hidden;
    }
  }

  &__order {
    @apply flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1;

    #{$card} & {
      @apply flex-row;
    }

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

    #{$card} & {
      @apply justify-between;
    }
  }

  &__reorder {
    @apply shrink-0;
  }

  &__lines {
    @apply col-span-full;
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
