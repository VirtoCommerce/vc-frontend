<template>
  <span class="order-items-summary">
    <template v-if="matchedItems.length">
      {{ $t("pages.account.orders.quick_list.contains") }}

      <template v-for="(item, index) in matchedItems" :key="item.id">
        <template v-if="index">{{ listSeparator }}</template>

        <VcBadge
          v-if="item.isGift"
          class="order-items-summary__gift"
          color="secondary"
          variant="soft"
          size="sm"
          rounded
        >
          {{ $t("shared.checkout.accepted_gifts.gift_label") }}
        </VcBadge>

        <OrderHighlightedLine :item="item" :keyword="keyword" clipped />
        {{ $t("pages.account.orders.quick_list.quantity", { quantity: $n(item.quantity) }) }}
      </template>
    </template>

    <template v-else>
      {{ $t("pages.account.orders.quick_list.items_summary", { names: itemNames }, items.length) }}
    </template>
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import OrderHighlightedLine from "./order-highlighted-line.vue";
import type { OrderLineItemType } from "@/core/api/graphql/types";

interface IProps {
  items: OrderLineItemType[];
  /** The items the search found; they are named instead of all the items. */
  matchedItems: OrderLineItemType[];
  keyword?: string;
}

const props = defineProps<IProps>();

const { t } = useI18n();

const listSeparator = computed(() => t("pages.account.orders.quick_list.list_separator"));
const itemNames = computed(() => props.items.map((item) => item.name).join(listSeparator.value));
</script>

<style lang="scss">
.order-items-summary {
  @apply line-clamp-1;

  &__gift {
    @apply me-1;
  }
}
</style>
