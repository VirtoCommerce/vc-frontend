<template>
  <VcItemCard class="orders-list-card" :title="order.number" :to="orderRoute" :target="linkTarget" :meta="meta">
    <template #description>
      <span class="orders-list-card__date">{{ $d(order.createdDate, "short") }}</span>

      <OrderItemsSummary
        v-if="sortedItems.length || matchedItems.length"
        :items="sortedItems"
        :matched-items="matchedItems"
        :keyword="keyword"
      />

      <OrderThumbnails v-if="sortedItems.length" class="orders-list-card__thumbnails" :items="sortedItems" />
    </template>

    <template #value>
      <span v-for="total in totals" :key="total.currency.code" class="orders-list-card__total">
        <VcPriceDisplay :value="total" />
      </span>
    </template>

    <template v-if="sortedItems.length" #default>
      <span :id="titleId" hidden>{{ order.number }}</span>

      <div class="orders-list-card__actions">
        <VcButton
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
          :append-icon="expanded ? 'chevron-up' : 'chevron-down'"
          :aria-expanded="expanded"
          :aria-controls="expanded ? linesId : undefined"
          :aria-describedby="titleId"
          :data-test-id="`order-${order.number}-items-button`"
          @click="expanded = !expanded"
        >
          {{ itemsLabel }}
        </VcButton>
      </div>

      <div v-if="expanded" :id="linesId" class="orders-list-card__lines">
        <OrderLinesPreview :items="sortedItems" :keyword="keyword" />
      </div>
    </template>

    <template #status>
      <OrderStatus :status="order.status" :display-value="order.statusDisplayValue" wrap />
    </template>
  </VcItemCard>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useComponentId } from "@/ui-kit/composables";
import { useOrdersListItem } from "../../composables/useOrdersListItem";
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
}

const props = defineProps<IProps>();

const { t } = useI18n();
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

const titleId = useComponentId("orders-list-card-title");
const linesId = useComponentId("orders-list-card-lines");

const expanded = ref(false);

const meta = computed<VcItemCardMetaType[]>(() => [
  { icon: "user", hiddenLabel: t("pages.account.orders.buyer_name_label"), text: buyerName.value },
  { icon: "hash", text: purchaseOrder.value },
  { icon: "receipt", text: invoice.value },
  { icon: "package", text: units.value ? unitsLabel.value : undefined },
]);
</script>

<style lang="scss">
.orders-list-card {
  &__date,
  &__total {
    @apply block;
  }

  &__thumbnails {
    @apply my-1.5;
  }

  &__actions {
    @apply flex flex-wrap items-center justify-between gap-2;

    @media print {
      @apply hidden;
    }
  }

  &__lines {
    @apply mt-2;
  }
}
</style>
