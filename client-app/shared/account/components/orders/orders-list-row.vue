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
                <template v-if="index">, </template>

                <OrderHighlightedText :text="item.name" :keyword="keyword" />
                {{ $t("pages.account.orders.quick_list.quantity", { quantity: item.quantity }) }}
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

            <OrderLinesPreview :items="sortedItems" compact />
          </div>
        </template>
      </VcTooltip>

      <OrderThumbnails v-if="items.length" class="orders-list-row__thumbnails" :items="sortedItems" />
    </div>

    <div class="orders-list-row__order">
      <span class="orders-list-row__date">{{ $d(order.createdDate) }}</span>

      <OrderStatus :status="order.status" :display-value="order.statusDisplayValue" />
    </div>

    <div class="orders-list-row__total">
      <span v-for="total in totals" :key="total.currency.code" class="orders-list-row__sum">
        {{ total.formattedAmount }}
      </span>

      <span v-if="units" class="orders-list-row__units">
        {{ $t("pages.account.orders.quick_list.units", units) }}
      </span>
    </div>

    <div v-if="items.length" class="orders-list-row__toggle">
      <VcButton
        v-if="mobile"
        size="sm"
        color="secondary"
        variant="ghost"
        :append-icon="expanded ? 'chevron-up' : 'chevron-down'"
        :aria-expanded="expanded"
        :aria-controls="linesId"
        :data-test-id="`order-${order.number}-items-button`"
        @click="expanded = !expanded"
      >
        {{ $t("pages.account.orders.quick_list.items", items.length) }}
      </VcButton>

      <VcButton
        v-else
        size="sm"
        color="secondary"
        variant="ghost"
        :icon="expanded ? 'chevron-up' : 'chevron-down'"
        :aria-label="toggleLabel"
        :aria-expanded="expanded"
        :aria-controls="linesId"
        :data-test-id="`order-${order.number}-items-button`"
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
import { useComponentId } from "@/ui-kit/composables";
import OrderStatus from "../order-status.vue";
import OrderHighlightedText from "./order-highlighted-text.vue";
import OrderLinesPreview from "./order-lines-preview.vue";
import OrderThumbnails from "./order-thumbnails.vue";
import type { OrderScopeType } from "../../types";
import type { CustomerOrderType } from "@/core/api/graphql/types";

interface IProps {
  order: CustomerOrderType;
  orderScope: OrderScopeType;
  keyword?: string;
  /** Card layout: the lines open from a labelled button and the quick view is off. */
  mobile?: boolean;
}

const props = defineProps<IProps>();

const { t } = useI18n();
const { browserTarget } = useBrowserTarget();

const titleId = useComponentId("orders-list-row-title");
const linesId = useComponentId("orders-list-row-lines");

const expanded = ref(false);

const items = computed(() => props.order.items ?? []);
const keywordWords = computed(() => getKeywordWords(props.keyword ?? ""));
const matchedItems = computed(() => items.value.filter((item) => isLineItemMatched(item, keywordWords.value)));
const sortedItems = computed(() => sortLineItemsByKeyword(items.value, props.keyword ?? ""));

const itemNames = computed(() => sortedItems.value.map((item) => item.name).join(", "));
const units = computed(() => items.value.reduce((sum, item) => sum + item.quantity, 0));
const totals = computed(() => getDisplayTotals(props.order));

const itemsAndUnits = computed(() =>
  t("pages.account.orders.quick_list.items_and_units", {
    items: t("pages.account.orders.quick_list.items", items.value.length),
    units: t("pages.account.orders.quick_list.units", units.value),
  }),
);

const details = computed(() => {
  const parts = [
    props.orderScope === "organization" ? props.order.customerName : undefined,
    props.order.purchaseOrderNumber
      ? t("pages.account.orders.quick_list.purchase_order", { number: props.order.purchaseOrderNumber })
      : undefined,
  ];

  return parts.filter(Boolean).join(" · ");
});

const toggleLabel = computed(() =>
  t(expanded.value ? "pages.account.orders.quick_list.hide_items" : "pages.account.orders.quick_list.show_items", {
    number: props.order.number,
  }),
);

const orderRoute = computed(() => ({ name: ROUTES.ORDER_DETAILS.NAME, params: { orderId: props.order.id } }));
const linkTarget = computed(() => (browserTarget.value === BrowserTargetType.BLANK ? "_blank" : undefined));
const linkRel = computed(() => (browserTarget.value === BrowserTargetType.BLANK ? "noopener noreferrer" : undefined));
</script>

<style lang="scss">
.orders-list-row {
  @apply grid gap-x-5 gap-y-3 border-b border-neutral-200 px-4 py-4;

  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas:
    "lead   lead"
    "order  total"
    "toggle toggle"
    "lines  lines";

  &:last-child {
    @apply border-b-0;
  }

  @media (width >= theme("screens.sm")) {
    @apply items-center px-5;

    grid-template-columns: minmax(0, 1fr) 9rem 8rem 2rem;
    grid-template-areas:
      "lead  order total toggle"
      "lines lines lines lines";
  }

  &__lead {
    @apply flex min-w-0 flex-col gap-2.5;

    grid-area: lead;

    @media (width >= theme("screens.sm")) {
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

  &__quick-view-title {
    @apply pb-1.5 font-bold;
  }

  &__thumbnails {
    @apply shrink-0;

    @media (width >= theme("screens.sm")) {
      @apply w-[10.5rem];
    }
  }

  &__order {
    @apply flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1;

    grid-area: order;

    @media (width >= theme("screens.sm")) {
      @apply flex-col items-start;
    }
  }

  &__date {
    @apply text-sm text-neutral-600;
  }

  &__total {
    @apply flex flex-col items-end text-end;

    grid-area: total;
  }

  &__sum {
    @apply text-base font-bold text-neutral-950;
  }

  &__units {
    @apply text-sm text-neutral-600;
  }

  &__toggle {
    @apply -ms-2 border-t border-neutral-200 pt-2;

    grid-area: toggle;

    @media (width >= theme("screens.sm")) {
      @apply ms-0 justify-self-end border-t-0 pt-0;
    }
  }

  &__lines {
    grid-area: lines;
  }

  @media print {
    &__toggle {
      @apply hidden;
    }
  }
}
</style>
