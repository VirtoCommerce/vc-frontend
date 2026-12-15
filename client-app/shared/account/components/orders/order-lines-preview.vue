<template>
  <ul class="order-lines-preview" :class="{ 'order-lines-preview--compact': compact }">
    <li v-for="item in items" :key="item.id" class="order-lines-preview__line">
      <span class="order-lines-preview__photo">
        <VcImage class="order-lines-preview__image" :src="item.imageUrl" size-suffix="sm" alt="" lazy />
      </span>

      <span class="order-lines-preview__name">
        <OrderHighlightedText :text="item.name" :keyword="keyword" />
      </span>

      <span class="order-lines-preview__quantity">
        {{ $t("pages.account.orders.quick_list.quantity", { quantity: item.quantity }) }}
      </span>

      <span v-if="!compact" class="order-lines-preview__price">
        <VcPriceDisplay :value="item.placedPrice" />
      </span>
    </li>
  </ul>
</template>

<script setup lang="ts">
import OrderHighlightedText from "./order-highlighted-text.vue";
import type { OrderLineItemType } from "@/core/api/graphql/types";

interface IProps {
  items: OrderLineItemType[];
  keyword?: string;
  /** Smaller photos and no prices, for the quick view tooltip. */
  compact?: boolean;
}

defineProps<IProps>();
</script>

<style lang="scss">
.order-lines-preview {
  $compact: "";

  --photo-size: theme("size.10");

  @apply flex flex-col;

  &--compact {
    $compact: &;

    --photo-size: theme("size.8");
  }

  &__line {
    @apply grid items-center gap-3 border-t border-neutral-200 py-2;

    grid-template-columns: var(--photo-size) minmax(0, 1fr) auto auto;

    #{$compact} & {
      @apply gap-2.5 py-1.5;

      grid-template-columns: var(--photo-size) minmax(0, 1fr) auto;
    }
  }

  &__photo {
    @apply flex size-[--photo-size] items-center justify-center rounded-[--vc-radius] border border-neutral-200 bg-additional-50 p-0.5;

    --vc-image-object-fit: contain;
  }

  &__image {
    @apply size-full rounded-[inherit];
  }

  &__name {
    @apply line-clamp-2 min-w-0 text-sm text-neutral-900;

    #{$compact} & {
      @apply line-clamp-3 text-xs;
    }
  }

  &__quantity {
    @apply text-sm font-bold tabular-nums text-neutral-900;

    #{$compact} & {
      @apply text-xs;
    }
  }

  &__price {
    @apply min-w-20 text-end text-sm;
  }
}
</style>
