import { useClipboard } from "@vueuse/core";
import { computed, toValue } from "vue";
import { useI18n } from "vue-i18n";
import { useNotifications } from "@/shared/notification";
import type { MaybeRefOrGetter } from "vue";

const COPY_NOTIFICATION_DURATION = 4000;

/** The coupon's code in upper case, to show, and `copyCoupon`, which copies that same text. */
export function useCouponCopy(code: MaybeRefOrGetter<string | undefined>) {
  const { t } = useI18n();
  const { copy, isSupported } = useClipboard();
  const notifications = useNotifications();

  const couponCode = computed(() => toValue(code)?.toUpperCase());

  async function copyCoupon(): Promise<void> {
    if (!isSupported.value || !couponCode.value?.trim()) {
      return;
    }

    await copy(couponCode.value);

    notifications.success({
      text: t("shared.account.promotion_coupons.clipboard_success"),
      duration: COPY_NOTIFICATION_DURATION,
      single: true,
    });
  }

  return { couponCode, copyCoupon };
}
