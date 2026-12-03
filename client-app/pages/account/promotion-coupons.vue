<template>
  <div class="promotion-coupons">
    <VcTypography tag="h1">
      {{ $t("pages.account.promotion_coupons.title") }}
    </VcTypography>

    <div v-if="loading" class="promotion-coupons__wrapper">
      <CouponItemSkeleton v-for="item in 5" :key="item" />
    </div>

    <div v-else-if="coupons.length">
      <div class="promotion-coupons__wrapper" :class="{ 'promotion-coupons__wrapper--cards': isMobile }">
        <component
          :is="isMobile ? CouponRecordCard : CouponItem"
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

    <VcEmptyView v-else :text="$t('pages.account.promotion_coupons.no_lists')" icon="outline-lists" />
  </div>
</template>

<script setup lang="ts">
import { useBreakpoints } from "@vueuse/core";
import { CouponItem, CouponRecordCard, usePromotionCoupons } from "@/shared/account";
import { BREAKPOINTS } from "@/ui-kit/constants";
import CouponItemSkeleton from "@/shared/account/components/coupon-item-skeleton.vue";

const { loading, coupons, page, pagesCount } = usePromotionCoupons();
const isMobile = useBreakpoints(BREAKPOINTS).smaller("lg");
</script>

<style lang="scss">
.promotion-coupons {
  &__wrapper {
    @apply space-y-2.5;

    &--cards {
      @apply flex flex-col gap-3 space-y-0;
    }
  }

  &__pagination {
    @apply mt-5;
  }
}
</style>
