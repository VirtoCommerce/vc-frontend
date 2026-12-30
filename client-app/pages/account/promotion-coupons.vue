<template>
  <div class="promotion-coupons">
    <VcTypography tag="h1">
      {{ $t("pages.account.promotion_coupons.title") }}
    </VcTypography>

    <div v-if="loading" class="promotion-coupons__wrapper">
      <ItemCardSkeleton v-if="isMobile" :rows="SKELETON_ROWS" meta status />

      <template v-else>
        <CouponItemSkeleton v-for="item in SKELETON_ROWS" :key="item" />
      </template>
    </div>

    <div v-else-if="coupons.length">
      <div class="promotion-coupons__wrapper">
        <component
          :is="isMobile ? CouponMobileCard : CouponItem"
          v-for="coupon in coupons"
          :key="coupon.id"
          :coupon="coupon"
        />
      </div>

      <VcPagination
        v-if="pagesCount > 1"
        v-model:page="page"
        :pages="pagesCount"
        class="promotion-coupons__pagination"
      />
    </div>

    <VcEmptyView
      v-else
      icon="coupons"
      :text="$t('pages.account.promotion_coupons.empty_states.no_data.title')"
      :description="$t('pages.account.promotion_coupons.empty_states.no_data.description')"
    />
  </div>
</template>

<script setup lang="ts">
import { CouponItem, usePromotionCoupons } from "@/shared/account";
import { useBreakpoints } from "@/ui-kit/composables";
import { BREAKPOINTS } from "@/ui-kit/constants";
import CouponItemSkeleton from "@/shared/account/components/coupon-item-skeleton.vue";
import CouponMobileCard from "@/shared/account/components/coupon-mobile-card.vue";
import ItemCardSkeleton from "@/shared/common/components/item-card-skeleton.vue";

const SKELETON_ROWS = 5;

const { loading, coupons, page, pagesCount } = usePromotionCoupons();

const isMobile = useBreakpoints(BREAKPOINTS).smaller("lg");
</script>

<style lang="scss">
.promotion-coupons {
  &__wrapper {
    @apply flex flex-col gap-y-2.5;

    @media (width < theme("screens.lg")) {
      @apply gap-y-[var(--vc-table-mobile-cards-gap,0.75rem)];
    }
  }

  &__pagination {
    @apply mt-5;
  }
}
</style>
