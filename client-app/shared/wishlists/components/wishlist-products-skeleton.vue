<template>
  <div v-if="isMobile" class="wishlist-products-skeleton wishlist-products-skeleton--mobile">
    <WishlistProductItemSkeleton v-for="i in itemsCount" :key="i" class="wishlist-products-skeleton__item" />
  </div>

  <div v-else class="wishlist-products-skeleton wishlist-products-skeleton--desktop">
    <WishlistProductItemSkeleton v-for="i in itemsCount" :key="i" class="wishlist-products-skeleton__item" />
  </div>
</template>

<script lang="ts" setup>
import { breakpointsTailwind, useBreakpoints } from "@vueuse/core";
import WishlistProductItemSkeleton from "@/shared/wishlists/components/wishlist-product-item-skeleton.vue";

interface IProps {
  itemsCount: number;
}

defineProps<IProps>();

const breakpoints = useBreakpoints(breakpointsTailwind);

const isMobile = breakpoints.smaller("lg");
</script>

<style lang="scss">
.wishlist-products-skeleton {
  $desktop: "";

  // One loading card a line, as the loaded rows stand there.
  &--mobile {
    @apply flex flex-col gap-4;
  }

  &--desktop {
    @apply flex flex-col rounded border bg-additional-50 shadow-sm;

    $desktop: &;
  }

  &__item {
    #{$desktop} & {
      @apply even:bg-neutral-50;
    }
  }
}
</style>
