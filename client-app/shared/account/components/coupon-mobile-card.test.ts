import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createI18n } from "vue-i18n";
import { VcChip, VcItemCard } from "@/ui-kit/components/molecules";
import CouponMobileCard from "./coupon-mobile-card.vue";
import type { PromotionCouponType } from "@/core/api/graphql/types";

const mocks = vi.hoisted(() => ({ copy: vi.fn() }));

vi.mock("@vueuse/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@vueuse/core")>()),
  useClipboard: () => ({ copy: mocks.copy, isSupported: { value: true } }),
}));

vi.mock("@/shared/notification", () => ({ useNotifications: () => ({ success: vi.fn() }) }));

const i18n = createI18n({
  legacy: false,
  locale: "en",
  messages: {
    en: {
      shared: {
        account: {
          promotion_coupons: {
            expires: "Expires",
            expires_on: "Expires {date}",
            click_to_copy: "Click to copy",
            tap_to_copy: "Tap to copy",
          },
        },
      },
    },
  },
  datetimeFormats: { en: { short: { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "UTC" } } },
  missingWarn: false,
  fallbackWarn: false,
});

const COUPON: PromotionCouponType = {
  id: "coupon-1",
  name: "Winter sale",
  label: "-20%",
  description: "Twenty percent off boots",
  couponCode: "winter20",
  endDate: "2026-12-31T00:00:00Z",
};

const COPY_BUTTON = '[data-test-id="coupon-copy-button"] button';

enableAutoUnmount(afterEach);

beforeEach(() => {
  mocks.copy.mockReset();
});

function mountCoupon(overrides: Partial<PromotionCouponType> = {}) {
  return mount(CouponMobileCard, {
    props: { coupon: { ...COUPON, ...overrides } },
    global: {
      plugins: [i18n],
      components: { VcItemCard, VcChip },
      stubs: { VcIcon: true },
    },
  });
}

describe("CouponMobileCard", () => {
  it("shows every field of the coupon", () => {
    const wrapper = mountCoupon();

    for (const text of ["Winter sale", "-20%", "Twenty percent off boots", "WINTER20", "Expires 12/31/2026"]) {
      expect(wrapper.text()).toContain(text);
    }
  });

  it("copies the upper-case code", async () => {
    const button = mountCoupon().get(COPY_BUTTON);

    // CSS shows one of the two hints: "Tap" on touch screens, "Click" elsewhere.
    expect(button.text()).toMatch(/^WINTER20\s+Click to copy\s*Tap to copy$/);

    await button.trigger("click");

    expect(mocks.copy).toHaveBeenCalledWith("WINTER20");
  });

  it("wraps the title: the name, or the label, or the code", () => {
    // The card cuts its own title, but not the content of the slot.
    const title = (overrides: Partial<PromotionCouponType> = {}) =>
      mountCoupon(overrides).get('[data-test-id="item-card-custom-title"]').text();

    expect(title()).toBe("Winter sale");
    expect(title({ name: undefined })).toBe("-20%");
    expect(title({ name: undefined, label: undefined })).toBe("WINTER20");
  });

  it("has no copy button without a code and no expiry without a date", () => {
    const wrapper = mountCoupon({ couponCode: undefined, endDate: undefined });

    expect(wrapper.find(COPY_BUTTON).exists()).toBe(false);
    expect(wrapper.text()).not.toContain("Expires");
  });
});
