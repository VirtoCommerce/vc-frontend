<template>
  <span class="order-highlighted-line">
    <template v-if="isFoundBySku">
      <OrderHighlightedText :text="item.sku" :keyword="keyword" />{{
        $t("pages.account.orders.quick_list.details_separator")
      }}
    </template>

    <OrderHighlightedText :text="item.name" :keyword="keyword" :clipped="clipped" />
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { hasEveryKeywordWord, splitTextByKeyword } from "@/core/utilities";
import OrderHighlightedText from "./order-highlighted-text.vue";
import type { OrderLineItemType } from "@/core/api/graphql/types";

interface IProps {
  item: Pick<OrderLineItemType, "name" | "sku">;
  keyword?: string;
  /** The line is cut to one row: a long name is shortened before the match, the SKU stays whole. */
  clipped?: boolean;
}

const props = defineProps<IProps>();

const isFoundBySku = computed(() => {
  const keyword = props.keyword ?? "";

  return (
    !hasEveryKeywordWord(props.item.name, keyword) &&
    splitTextByKeyword(props.item.sku, keyword).some((segment) => segment.matched)
  );
});
</script>
