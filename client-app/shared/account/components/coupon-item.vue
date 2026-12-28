<template>
  <CouponMobileCard v-if="isMobile && !compact" :coupon="coupon">
    <template v-if="$slots['after-description']" #default>
      <slot name="after-description" />
    </template>
  </CouponMobileCard>

  <VcWidget v-else :class="['coupon-item', { 'coupon-item--compact': compact }]" :shadow="!compact">
    <template #default-container>
      <div class="coupon-item__wrapper">
        <div class="coupon-item__title">
          <p>{{ coupon.label }}</p>
        </div>

        <div class="coupon-item__name">
          <p>{{ coupon.name }}</p>
        </div>

        <div class="coupon-item__description">
          <p class="coupon-item__description-text">{{ coupon.description }}</p>

          <!-- Extra line under the description (e.g. uses left in a plugin), shown at every width in both layouts.
               Facade contract: keep the slot name. -->
          <slot name="after-description" />
        </div>

        <div class="coupon-item__end-date">
          <template v-if="coupon.endDate">
            <span class="coupon-item__end-date-label">{{ $t("shared.account.promotion_coupons.expires") }}</span>

            <span class="coupon-item__end-date-value">{{ $d(coupon.endDate, "short") }}</span>
          </template>
        </div>

        <div class="coupon-item__code">
          <button type="button" class="coupon-item__code-button" @click="copyCoupon(coupon.couponCode?.toUpperCase())">
            <span class="coupon-item__code-value">{{ coupon.couponCode?.toUpperCase() }}</span>

            <span class="coupon-item__click-label">
              {{ $t("shared.account.promotion_coupons.click_to_copy") }}
            </span>

            <span class="coupon-item__tap-label">
              {{ $t("shared.account.promotion_coupons.tap_to_copy") }}
            </span>
          </button>
        </div>
      </div>
    </template>
  </VcWidget>
</template>

<script setup lang="ts">
import { useBreakpoints } from "@vueuse/core";
import { BREAKPOINTS } from "@/ui-kit/constants";
import { useCouponCopy } from "../composables/useCouponCopy";
import CouponMobileCard from "./coupon-mobile-card.vue";
import type { PromotionCouponType } from "@/core/api/graphql/types";

interface IProps {
  coupon: PromotionCouponType;
  /**
   * Layout for narrow containers (e.g. a widget column): name, description and expiry stack between the label and
   * the code, and the card switches layouts on its own width, not the viewport's.
   */
  compact?: boolean;
}

withDefaults(defineProps<IProps>(), { compact: false });

const { copyCoupon } = useCouponCopy();

const isMobile = useBreakpoints(BREAKPOINTS).smaller("lg");
</script>

<style lang="scss">
.coupon-item {
  $compact: "";

  // Compact switches on the card's own width: it is reused in columns narrower than the viewport suggests.
  &--compact {
    $compact: &;

    container-type: inline-size;
  }

  &__wrapper {
    @apply p-4 grid grid-cols-12 gap-5;

    // Compact: everything stacked under the label in a narrow card; label 2 | name, description, expiry 7 | code 3
    // (one more than the regular card's 2) in a wide one.
    #{$compact} & {
      @apply flex flex-col gap-y-1;

      @container (min-width: theme("containers.2xl")) {
        @apply grid grid-cols-12 gap-x-5 gap-y-1;
      }
    }
  }

  &__title {
    @apply col-span-2 flex items-center justify-center font-bold text-xl text-success-500 text-center;

    #{$compact} & {
      @apply justify-start text-start;

      @container (min-width: theme("containers.2xl")) {
        @apply col-span-2 col-start-1 row-span-3 row-start-1 justify-center text-center;
      }
    }
  }

  &__name {
    @apply col-span-3 flex items-center font-bold;

    #{$compact} & {
      @container (min-width: theme("containers.2xl")) {
        @apply col-span-7 col-start-3 row-start-1;
      }
    }
  }

  &__description {
    @apply col-span-3 flex flex-col justify-center text-sm;

    @media (min-width: theme("screens.2xl")) {
      @apply col-span-4;
    }

    #{$compact} & {
      @container (min-width: theme("containers.2xl")) {
        @apply col-span-7 col-start-3 row-start-2;
      }
    }
  }

  &__description-text {
    @apply line-clamp-4;
  }

  &__end-date {
    @apply col-span-2 flex flex-col items-center justify-center text-center text-xs gap-1;

    @media (min-width: theme("screens.2xl")) {
      @apply col-span-1;
    }

    #{$compact} & {
      @apply flex-row justify-start text-start;

      @container (min-width: theme("containers.2xl")) {
        @apply col-span-7 col-start-3 row-start-3;
      }
    }
  }

  &__end-date-label {
    @apply text-neutral-600;
  }

  &__end-date-value {
    @apply font-bold;
  }

  &__code {
    @apply col-span-2 flex items-center;

    #{$compact} & {
      @apply mt-2;

      @container (min-width: theme("containers.2xl")) {
        @apply col-span-3 col-start-10 row-span-3 row-start-1 mt-0;
      }
    }
  }

  &__code-value {
    @apply font-bold uppercase leading-5;

    // Not break-words: "anywhere" also lowers the code's min-content width, so a long code wraps inside the
    // w-full button instead of overflowing it.
    overflow-wrap: anywhere;
  }

  &__code-button {
    @apply w-full bg-secondary-50 border transition-colors border-dashed border-secondary-400 px-2.5 py-3 rounded flex flex-col;

    &:hover {
      @apply bg-secondary-100;
    }
  }

  &__click-label {
    @apply text-xs text-secondary-500;

    @media (pointer: coarse) {
      @apply hidden;
    }
  }

  &__tap-label {
    @apply hidden text-xs text-secondary-500;

    @media (pointer: coarse) {
      @apply inline;
    }
  }
}
</style>
