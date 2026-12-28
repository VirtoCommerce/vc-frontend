<template>
  <VcItemCard class="coupon-mobile-card" :title="title" :description="coupon.description ?? undefined" :meta="meta">
    <template v-if="$slots.default" #default>
      <slot />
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
        @click="copyCoupon(couponCode)"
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
const { copyCoupon } = useCouponCopy();

const couponCode = computed(() => props.coupon.couponCode?.toUpperCase());

// Every field of a coupon but its id may be empty.
const title = computed(() => props.coupon.name || props.coupon.label || couponCode.value);

const meta = computed<VcItemCardMetaType[]>(() => {
  const { name, label, endDate } = props.coupon;

  return [
    { icon: "tag", text: name && label ? label : undefined },
    {
      icon: "calendar-clock",
      text: endDate ? `${t("shared.account.promotion_coupons.expires")} ${d(endDate, "short")}` : undefined,
    },
  ];
});
</script>

<style lang="scss">
.coupon-mobile-card {
  &__code {
    @apply font-bold;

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
