<template>
  <div v-if="isMobile && !compact" class="coupon-item-skeleton">
    <ItemCardSkeleton :rows="1" meta status />
  </div>

  <VcWidget v-else :class="['coupon-item-skeleton', { 'coupon-item-skeleton--compact': compact }]">
    <template #default-container>
      <div class="coupon-item-skeleton__wrapper">
        <div class="coupon-item-skeleton__title">
          <div class="coupon-item-skeleton__line">&nbsp;</div>
        </div>

        <div class="coupon-item-skeleton__name">
          <div class="coupon-item-skeleton__line">&nbsp;</div>
        </div>

        <div class="coupon-item-skeleton__description">
          <div class="coupon-item-skeleton__line">&nbsp;</div>

          <div v-if="compact" class="coupon-item-skeleton__line">&nbsp;</div>
        </div>

        <div class="coupon-item-skeleton__end-date">
          <div class="coupon-item-skeleton__line">&nbsp;</div>
        </div>

        <div class="coupon-item-skeleton__code">
          <div class="coupon-item-skeleton__line">&nbsp;</div>
        </div>
      </div>
    </template>
  </VcWidget>
</template>

<script setup lang="ts">
import { useBreakpoints } from "@vueuse/core";
import { BREAKPOINTS } from "@/ui-kit/constants";
import ItemCardSkeleton from "@/shared/common/components/item-card-skeleton.vue";

interface IProps {
  /** Matches CouponItem's compact layout, so the placeholder has the shape of the card that replaces it. */
  compact?: boolean;
}

withDefaults(defineProps<IProps>(), { compact: false });

const isMobile = useBreakpoints(BREAKPOINTS).smaller("lg");
</script>

<style lang="scss">
.coupon-item-skeleton {
  $compact: "";

  // Compact: the same placement as CouponItem's compact layout (see coupon-item.vue), switched on the card's own width.
  &--compact {
    $compact: &;

    container-type: inline-size;
  }

  &__wrapper {
    @apply p-4 grid grid-cols-12 gap-5 animate-pulse;

    #{$compact} & {
      @apply flex flex-col gap-y-1;

      @container (min-width: theme("containers.2xl")) {
        @apply grid grid-cols-12 gap-x-5 gap-y-1;
      }
    }
  }

  // In compact, lines take the real card's line boxes (and the code its button), so the card replacing it doesn't jump.
  &__title {
    @apply col-span-2 flex items-center justify-center;

    #{$compact} & {
      @apply justify-start;

      --height: theme("lineHeight.7");

      @container (min-width: theme("containers.2xl")) {
        @apply col-span-2 col-start-1 row-span-3 row-start-1 justify-center;
      }
    }
  }

  &__name {
    @apply col-span-3 flex items-center;

    #{$compact} & {
      --height: theme("lineHeight.6");

      @container (min-width: theme("containers.2xl")) {
        @apply col-span-7 col-start-3 row-start-1;
      }
    }
  }

  &__description {
    @apply col-span-3 flex items-center;

    #{$compact} & {
      @apply flex-col gap-y-1;

      --height: theme("lineHeight.5");

      @container (min-width: theme("containers.2xl")) {
        @apply col-span-7 col-start-3 row-start-2;
      }
    }
  }

  &__end-date {
    @apply col-span-2 flex flex-col items-center;

    #{$compact} & {
      @apply flex-row;

      @container (min-width: theme("containers.2xl")) {
        @apply col-span-7 col-start-3 row-start-3;
      }
    }
  }

  &__code {
    @apply col-span-2 flex items-center;

    // Code button: py-3, a leading-5 code, a text-xs label and a 1px border on each side.
    #{$compact} & {
      @apply mt-2;

      --height: calc(theme("spacing.6") + theme("lineHeight.5") + theme("lineHeight.4") + 2px);

      @container (min-width: theme("containers.2xl")) {
        @apply col-span-3 col-start-10 row-span-3 row-start-1 mt-0;
      }
    }
  }

  &__line {
    @apply rounded h-[var(--height,1rem)] bg-neutral-100 w-full;
  }
}
</style>
