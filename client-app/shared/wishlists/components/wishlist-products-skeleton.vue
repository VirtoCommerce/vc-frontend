<template>
  <div class="wishlist-products-skeleton">
    <WishlistProductItemSkeleton v-for="i in itemsCount" :key="i" class="wishlist-products-skeleton__item" />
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
// Under lg one loading card a line, as the loaded rows stand there. From lg the rows of the list's table.
.wishlist-products-skeleton {
  @apply flex flex-col;

  @media (width < theme("screens.lg")) {
    @apply gap-4;
  }

  @media (width >= theme("screens.lg")) {
    @apply rounded border bg-additional-50 shadow-sm;
  }

  &__item {
    @media (width >= theme("screens.lg")) {
      @apply even:bg-neutral-50;
    }
  }
}
</style>
