import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createI18n } from "vue-i18n";
import { VcChip, VcItemCard } from "@/ui-kit/components/molecules";
import CouponItem from "./coupon-item.vue";
import type { PromotionCouponType } from "@/core/api/graphql/types";

const mocks = await vi.hoisted(async () => {
  const { ref } = await import("vue");

  return { isMobile: ref(true), copyCoupon: vi.fn() };
});

vi.mock("@vueuse/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@vueuse/core")>()),
  useBreakpoints: () => ({ smaller: (name: string) => (name === "lg" ? mocks.isMobile : { value: false }) }),
}));

vi.mock("../composables/useCouponCopy", () => ({ useCouponCopy: () => ({ copyCoupon: mocks.copyCoupon }) }));

const i18n = createI18n({
  legacy: false,
  locale: "en",
  messages: {
    en: {
      shared: {
        account: {
          promotion_coupons: { expires: "Expires", click_to_copy: "Click to copy", tap_to_copy: "Tap to copy" },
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
  mocks.isMobile.value = true;
  mocks.copyCoupon.mockReset();
});

function mountCoupon(overrides: Partial<PromotionCouponType> = {}, compact = false) {
  return mount(CouponItem, {
    props: { coupon: { ...COUPON, ...overrides }, compact },
    slots: { "after-description": "<b data-test-id='uses-left'>2 uses left</b>" },
    global: {
      plugins: [i18n],
      components: { VcItemCard, VcChip },
      stubs: { VcIcon: true, VcWidget: { template: "<section><slot name='default-container' /></section>" } },
    },
  });
}

describe("CouponItem", () => {
  it("shows every field of the coupon in the phone card", () => {
    const wrapper = mountCoupon();

    expect(wrapper.findComponent(VcItemCard).exists()).toBe(true);

    for (const text of ["Winter sale", "-20%", "Twenty percent off boots", "WINTER20", "Expires 12/31/2026"]) {
      expect(wrapper.text()).toContain(text);
    }
  });

  it("copies the upper-case code from the phone card", async () => {
    const button = mountCoupon().get(COPY_BUTTON);

    // CSS shows one of the two hints: "Tap" on touch screens, "Click" elsewhere.
    expect(button.text()).toMatch(/^WINTER20\s+Click to copy\s*Tap to copy$/);

    await button.trigger("click");

    expect(mocks.copyCoupon).toHaveBeenCalledWith("WINTER20");
  });

  it("shows the after-description line in each layout", () => {
    expect(mountCoupon().find('[data-test-id="uses-left"]').exists()).toBe(true);
    expect(mountCoupon({}, true).find('[data-test-id="uses-left"]').exists()).toBe(true);

    mocks.isMobile.value = false;

    expect(mountCoupon().find('[data-test-id="uses-left"]').exists()).toBe(true);
  });

  it("keeps its own layout on desktop and when compact", () => {
    expect(mountCoupon({}, true).findComponent(VcItemCard).exists()).toBe(false);

    mocks.isMobile.value = false;

    expect(mountCoupon().findComponent(VcItemCard).exists()).toBe(false);
  });

  it("titles the phone card with the label, then with the code, when the name is empty", () => {
    const title = (overrides: Partial<PromotionCouponType>) =>
      mountCoupon(overrides).findComponent(VcItemCard).props("title");

    expect(title({ name: undefined })).toBe("-20%");
    expect(title({ name: undefined, label: undefined })).toBe("WINTER20");
  });

  it("has no copy button without a code and no expiry without a date", () => {
    const wrapper = mountCoupon({ couponCode: undefined, endDate: undefined });

    expect(wrapper.find(COPY_BUTTON).exists()).toBe(false);
    expect(wrapper.text()).not.toContain("Expires");
  });
});
