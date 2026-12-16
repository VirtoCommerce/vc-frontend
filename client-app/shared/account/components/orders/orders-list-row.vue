<template>
  <article class="orders-list-row" :aria-labelledby="titleId">
    <div class="orders-list-row__lead">
      <VcTooltip class="orders-list-row__summary" placement="bottom-start" width="24rem" :disabled="mobile || expanded">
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

            <span v-if="hiddenQuickViewCount" class="orders-list-row__quick-view-more">
              {{
                $t("pages.account.orders.quick_list.more_items", { n: $n(hiddenQuickViewCount) }, hiddenQuickViewCount)
              }}
            </span>
          </div>
        </template>
      </VcTooltip>

      <OrderThumbnails v-if="items.length" class="orders-list-row__thumbnails" :items="sortedItems" />
    </div>

    <div class="orders-list-row__order">
      <span class="orders-list-row__date">{{ $d(order.createdDate, "short") }}</span>

      <OrderStatus :status="order.status" :display-value="order.statusDisplayValue" />
    </div>

    <div class="orders-list-row__total">
      <span v-for="total in totals" :key="total.currency.code" class="orders-list-row__sum">
        <VcPriceDisplay :value="total" />
      </span>

      <span v-if="units" class="orders-list-row__units">
        {{ $t("pages.account.orders.quick_list.units", { n: $n(units) }, units) }}
      </span>
    </div>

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
        class="orders-list-row__toggle-text-button"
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
        class="orders-list-row__toggle-icon-button"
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

    <div v-if="expanded" :id="linesId" class="orders-list-row__lines">
      <OrderLinesPreview :items="sortedItems" :keyword="matchedItems.length ? keyword : ''" />
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useBrowserTarget } from "@/core/composables";
import { BrowserTargetType } from "@/core/enums";
import { getDisplayTotals, getKeywordWords, isLineItemMatched, sortLineItemsByKeyword } from "@/core/utilities";
import { ROUTES } from "@/router/routes/constants";
import { useModal } from "@/shared/modal";
import { useComponentId } from "@/ui-kit/composables";
import OrderStatus from "../order-status.vue";
import OrderHighlightedText from "./order-highlighted-text.vue";
import OrderLinesPreview from "./order-lines-preview.vue";
import OrderReorderModal from "./order-reorder-modal.vue";
import OrderThumbnails from "./order-thumbnails.vue";
import type { OrderScopeType } from "../../types";
import type { CustomerOrderType } from "@/core/api/graphql/types";

interface IProps {
  order: CustomerOrderType;
  orderScope: OrderScopeType;
  keyword?: string;
  /** Phones and touch screens: the hover quick view is off, the lines open only from the toggle. */
  mobile?: boolean;
}

const props = defineProps<IProps>();

// A larger order would run the quick view off the screen; the tooltip closes on mouse leave, so it cannot be scrolled.
const MAX_QUICK_VIEW_ITEMS = 8;

const { t, n } = useI18n();
const { browserTarget } = useBrowserTarget();
const { openModal } = useModal();

const titleId = useComponentId("orders-list-row-title");
const linesId = useComponentId("orders-list-row-lines");

const expanded = ref(false);

// Gifts are not what the customer ordered: order details lists them apart and reorder leaves them out.
const items = computed(() => (props.order.items ?? []).filter((item) => !item.isGift));
const keywordWords = computed(() => getKeywordWords(props.keyword ?? ""));
const matchedItems = computed(() => items.value.filter((item) => isLineItemMatched(item, keywordWords.value)));
const sortedItems = computed(() => sortLineItemsByKeyword(items.value, props.keyword ?? ""));
const quickViewItems = computed(() => sortedItems.value.slice(0, MAX_QUICK_VIEW_ITEMS));
const hiddenQuickViewCount = computed(() => sortedItems.value.length - quickViewItems.value.length);

const listSeparator = computed(() => t("pages.account.orders.quick_list.list_separator"));
const itemNames = computed(() => sortedItems.value.map((item) => item.name).join(listSeparator.value));
const itemsLabel = computed(() => t("pages.account.orders.quick_list.items", items.value.length));
const toggleIcon = computed(() => (expanded.value ? "chevron-up" : "chevron-down"));
const units = computed(() => items.value.reduce((sum, item) => sum + item.quantity, 0));
const totals = computed(() => getDisplayTotals(props.order));

const itemsAndUnits = computed(() =>
  t("pages.account.orders.quick_list.items_and_units", {
    items: itemsLabel.value,
    units: t("pages.account.orders.quick_list.units", { n: n(units.value) }, units.value),
  }),
);

const details = computed(() => {
  const parts = [
    props.orderScope === "organization" ? props.order.customerName : undefined,
    props.order.purchaseOrderNumber
      ? t("pages.account.orders.quick_list.purchase_order", { number: props.order.purchaseOrderNumber })
      : undefined,
  ];

  return parts.filter(Boolean).join(t("pages.account.orders.quick_list.details_separator"));
});

const orderRoute = computed(() => ({ name: ROUTES.ORDER_DETAILS.NAME, params: { orderId: props.order.id } }));
const linkTarget = computed(() => (browserTarget.value === BrowserTargetType.BLANK ? "_blank" : undefined));
const linkRel = computed(() => (browserTarget.value === BrowserTargetType.BLANK ? "noopener noreferrer" : undefined));

function openReorder(event: MouseEvent): void {
  openModal({
    component: OrderReorderModal,
    props: { order: props.order },
    triggerElement: event.currentTarget as HTMLElement,
  });
}
</script>

<style lang="scss">
.orders-list-row {
  @apply grid gap-x-5 gap-y-3 border-b border-neutral-200 px-4 py-4;

  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas:
    "lead   lead"
    "order  total"
    "actions actions";

  &:last-of-type {
    @apply border-b-0;
  }

  // The list is the container: the account sidebar, not the viewport, decides how much room a row gets.
  @container (width >= theme("containers.3xl")) {
    @apply items-center px-5;

    grid-template-columns: var(--orders-list-columns);
    grid-template-areas: "lead order total actions";
  }

  &__lead {
    @apply flex min-w-0 flex-col gap-2.5;

    grid-area: lead;

    @container (width >= theme("containers.3xl")) {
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
    @apply truncate text-sm text-neutral-700;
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

    @container (width >= theme("containers.3xl")) {
      @apply hidden;
    }

    @container (width >= theme("containers.4xl")) {
      @apply flex;
    }
  }

  &__order {
    @apply flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1;

    grid-area: order;

    @container (width >= theme("containers.3xl")) {
      @apply flex-col items-start;
    }
  }

  &__date {
    @apply text-sm text-neutral-600;
  }

  &__total {
    @apply flex min-w-0 flex-col items-end text-end;

    grid-area: total;
  }

  &__sum {
    @apply max-w-full break-words text-base font-bold;
  }

  &__units {
    @apply text-sm text-neutral-600;
  }

  &__actions {
    @apply flex items-center justify-between gap-3 border-t border-neutral-200 pt-2;

    grid-area: actions;

    @container (width >= theme("containers.3xl")) {
      @apply justify-end border-t-0 pt-0;
    }

    @media print {
      @apply hidden;
    }
  }

  &__reorder {
    @apply shrink-0;
  }

  // Cards get the labelled button, rows the square icon one: the switch follows the list's width, not the viewport.
  &__toggle-text-button {
    @container (width >= theme("containers.3xl")) {
      @apply hidden;
    }
  }

  &__toggle-icon-button {
    @container (width < theme("containers.3xl")) {
      @apply hidden;
    }
  }

  // Not a named area: an empty template row would still add the row gap under a collapsed row.
  &__lines {
    grid-column: 1 / -1;
  }
}
</style>
