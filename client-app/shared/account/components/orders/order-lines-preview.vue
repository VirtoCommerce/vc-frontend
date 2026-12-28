<template>
  <VcTable
    class="order-lines-preview"
    :class="{ 'order-lines-preview--compact': compact }"
    :items="lines"
    :description="$t('pages.account.orders.quick_list.items', { n: $n(lines.length) }, lines.length)"
    :hide-default-header="compact"
    :bordered="!compact"
    :mobile-bordered="!compact"
    mobile-breakpoint="md"
    hide-default-footer
  >
    <VcTableColumn id="name" v-slot="{ item }" :title="$t('common.labels.product')" row-header>
      <span class="order-lines-preview__product">
        <VcImage class="order-lines-preview__image" :src="item.imageUrl" size-suffix="sm" lazy alt="" />

        <span class="order-lines-preview__name">
          <OrderHighlightedLine :item="item" :keyword="keyword" />
        </span>
      </span>
    </VcTableColumn>

    <VcTableColumn
      v-if="!compact"
      id="price"
      v-slot="{ item }"
      :title="$t('common.labels.price_per_item')"
      align="right"
      width="9rem"
    >
      <VcPriceDisplay :value="item.price" />
    </VcTableColumn>

    <VcTableColumn
      id="quantity"
      v-slot="{ item }"
      :title="$t('common.labels.quantity')"
      align="right"
      :width="compact ? '4rem' : '6rem'"
    >
      <span class="order-lines-preview__quantity">
        {{ $t("pages.account.orders.quick_list.quantity", { quantity: $n(item.quantity) }) }}
      </span>
    </VcTableColumn>

    <template #mobile-item="{ item }">
      <div class="order-lines-preview__card">
        <VcImage class="order-lines-preview__image" :src="item.imageUrl" size-suffix="sm" lazy alt="" />

        <span class="order-lines-preview__name">
          <OrderHighlightedLine :item="item" :keyword="keyword" />
        </span>

        <span class="order-lines-preview__card-numbers">
          <VcPriceDisplay v-if="!compact" :value="item.price" />

          <span class="order-lines-preview__quantity">
            {{ $t("pages.account.orders.quick_list.quantity", { quantity: $n(item.quantity) }) }}
          </span>
        </span>
      </div>
    </template>
  </VcTable>
</template>

<script setup lang="ts">
import { computed } from "vue";
import OrderHighlightedLine from "./order-highlighted-line.vue";
import type { OrderLineItemType } from "@/core/api/graphql/types";

interface IProps {
  items: OrderLineItemType[];
  compact?: boolean;
  keyword?: string;
}

const props = defineProps<IProps>();

// The orders list loads lines without their products, so the names are plain text, not product links.
const lines = computed(() =>
  props.items.map((item) => ({
    id: item.id,
    name: item.name,
    sku: item.sku,
    imageUrl: item.imageUrl ?? undefined,
    price: item.showPlacedPrice ? item.placedPrice : item.price,
    quantity: item.quantity,
  })),
);
</script>

<style lang="scss">
.order-lines-preview {
  $compact: "";

  &--compact {
    $compact: &;
  }

  &__product {
    @apply flex items-center gap-3;
  }

  &__image {
    --vc-image-object-fit: contain;

    @apply size-10 shrink-0 rounded-[--vc-radius] border border-neutral-200;
  }

  &__name {
    @apply min-w-0 font-bold;

    // The quick view is a narrow tooltip; the opened lines show the full names.
    #{$compact} & {
      @apply line-clamp-2;
    }
  }

  &__quantity {
    @apply font-bold tabular-nums;
  }

  &__card {
    @apply grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 border-b border-neutral-200 px-3 py-2 text-sm;

    &:last-child {
      @apply border-b-0;
    }
  }

  &__card-numbers {
    @apply flex flex-col items-end;
  }
}
</style>
