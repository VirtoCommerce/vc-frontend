<template>
  <VcItemCard class="coupon-mobile-card" :description="coupon.description ?? undefined" :meta="meta">
    <template v-if="title" #title>
      <span class="coupon-mobile-card__title">{{ title }}</span>
    </template>

    <template v-if="couponCode" #status>
      <VcChip
        color="warning"
        variant="outline"
        size="sm"
        icon="copy"
        rounded
        clickable
        :nowrap="false"
        data-test-id="coupon-copy-button"
        @click="copyCoupon()"
      >
        <span class="coupon-mobile-card__code">
          {{ couponCode }}
          <span class="coupon-mobile-card__click-hint">
            {{ $t("shared.account.promotion_coupons.click_to_copy") }}
          </span>

          <span class="coupon-mobile-card__tap-hint">
            {{ $t("shared.account.promotion_coupons.tap_to_copy") }}
          </span>
        </span>
      </VcChip>
    </template>
  </VcItemCard>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useCouponCopy } from "../composables/useCouponCopy";
import type { PromotionCouponType } from "@/core/api/graphql/types";

interface IProps {
  coupon: PromotionCouponType;
}

const props = defineProps<IProps>();

const { t, d } = useI18n();
const { couponCode, copyCoupon } = useCouponCopy(() => props.coupon.couponCode);

// Every field of a coupon but its id may be empty. The name is shown nowhere else, so it wraps through `#title`.
const title = computed(() => props.coupon.name || props.coupon.label || couponCode.value);

const meta = computed<VcItemCardMetaType[]>(() => {
  const { name, label, endDate } = props.coupon;

  return [
    { icon: "tag", text: name && label ? label : undefined },
    {
      icon: "calendar-clock",
      text: endDate ? t("shared.account.promotion_coupons.expires_on", { date: d(endDate, "short") }) : undefined,
    },
  ];
});
</script>

<style lang="scss">
.coupon-mobile-card {
  &__title {
    @apply font-bold;
  }

  &__code {
    overflow-wrap: anywhere;
  }

  &__click-hint {
    @apply sr-only;

    @media (pointer: coarse) {
      @apply hidden;
    }
  }

  &__tap-hint {
    @apply hidden;

    @media (pointer: coarse) {
      @apply sr-only block;
    }
  }
}
</style>
