<template>
  <div class="wishlist-products-skeleton">
    <div class="wishlist-products-skeleton__container">
      <WishlistProductItemSkeleton v-for="i in itemsCount" :key="i" class="wishlist-products-skeleton__item" />
    </div>
  </div>
</template>

<script lang="ts" setup>
import WishlistProductItemSkeleton from "@/shared/wishlists/components/wishlist-product-item-skeleton.vue";

interface IProps {
  itemsCount: number;
}

defineProps<IProps>();
</script>

<style lang="scss">
@use "@/ui-kit/styles/line-item-compact" as *;

// The rows of the list's table in its box, or one loading card a line where the loaded rows are compact cards.
.wishlist-products-skeleton {
  @apply @container;

  &__container {
    @apply flex flex-col rounded-[--vc-radius] border bg-additional-50 shadow-sm;

    @include line-item-compact {
      @apply gap-3 rounded-none border-0 bg-transparent shadow-none;
    }
  }

  &__item {
    @apply even:bg-neutral-50;

    @include line-item-compact {
      @apply even:bg-additional-50;
    }
  }
}
</style>
