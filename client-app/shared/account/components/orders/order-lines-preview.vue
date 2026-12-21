<template>
  <VcLineItems
    class="order-lines-preview"
    :items="lines"
    :with-header="!compact"
    with-image
    :with-price="!compact"
    :browser-target="browserTarget"
  >
    <template v-if="!compact" #titles>
      <div class="order-lines-preview__quantity-title">
        {{ $t("common.labels.quantity") }}
      </div>
    </template>

    <template #default="{ item }">
      <span class="order-lines-preview__quantity">
        {{ $t("pages.account.orders.quick_list.quantity", { quantity: $n(item.quantity) }) }}
      </span>
    </template>
  </VcLineItems>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useBrowserTarget } from "@/core/composables";
import type { OrderLineItemType } from "@/core/api/graphql/types";

interface IProps {
  items: OrderLineItemType[];
  compact?: boolean;
}

const props = defineProps<IProps>();

const { browserTarget } = useBrowserTarget();

// The orders list loads lines without their products, so the lines carry no product link and are never shown as deleted.
const lines = computed(() =>
  props.items.map((item) => {
    const price = item.showPlacedPrice ? item.placedPrice : item.price;

    return {
      id: item.id,
      name: item.name,
      sku: item.sku,
      imageUrl: item.imageUrl,
      listPrice: price,
      actualPrice: price,
      quantity: item.quantity,
    };
  }),
);
</script>

<style lang="scss">
.order-lines-preview {
  &__quantity-title {
    @apply text-center;
  }

  // VcLineItems sizes its header column by this cell, so the cell must fit the "Quantity" title.
  &__quantity {
    @apply block min-w-20 text-center text-sm font-bold tabular-nums text-neutral-900;
  }
}
</style>
