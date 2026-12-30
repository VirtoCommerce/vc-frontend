import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import PromotionCoupons from "./promotion-coupons.vue";
import CouponItemSkeleton from "@/shared/account/components/coupon-item-skeleton.vue";
import CouponMobileCard from "@/shared/account/components/coupon-mobile-card.vue";
import ItemCardSkeleton from "@/shared/common/components/item-card-skeleton.vue";

const mocks = await vi.hoisted(async () => {
  const { defineComponent, ref } = await import("vue");

  return {
    isMobile: ref(false),
    loading: ref(false),
    CouponItem: defineComponent({ props: { coupon: { type: Object, required: true } }, setup: () => () => null }),
  };
});

vi.mock("@vueuse/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@vueuse/core")>()),
  useBreakpoints: () => ({ smaller: (name: string) => (name === "lg" ? mocks.isMobile : { value: false }) }),
}));

vi.mock("@/shared/account", async () => {
  const { ref } = await import("vue");

  return {
    CouponItem: mocks.CouponItem,
    usePromotionCoupons: () => ({
      loading: mocks.loading,
      coupons: ref([{ id: "coupon-1" }, { id: "coupon-2" }]),
      page: ref(1),
      pagesCount: ref(1),
    }),
  };
});

function mountPage() {
  return mount(PromotionCoupons, {
    global: {
      mocks: { $t: (key: string) => key },
      stubs: { VcTypography: true, CouponItemSkeleton: true, CouponMobileCard: true, ItemCardSkeleton: true },
    },
  });
}

beforeEach(() => {
  mocks.isMobile.value = false;
  mocks.loading.value = false;
});

describe("PromotionCoupons", () => {
  it("shows the coupons as rows on a desktop and as cards below lg", async () => {
    const page = mountPage();

    expect(page.findAllComponents(mocks.CouponItem)).toHaveLength(2);
    expect(page.findAllComponents(CouponMobileCard)).toHaveLength(0);

    mocks.isMobile.value = true;
    await nextTick();

    expect(page.findAllComponents(mocks.CouponItem)).toHaveLength(0);
    expect(page.findAllComponents(CouponMobileCard).map((card) => card.props("coupon").id)).toEqual([
      "coupon-1",
      "coupon-2",
    ]);
  });

  it("loads with five placeholders of the same layout", async () => {
    mocks.loading.value = true;
    const page = mountPage();

    expect(page.findAllComponents(CouponItemSkeleton)).toHaveLength(5);
    expect(page.findComponent(ItemCardSkeleton).exists()).toBe(false);

    mocks.isMobile.value = true;
    await nextTick();

    expect(page.findAllComponents(CouponItemSkeleton)).toHaveLength(0);
    expect(page.getComponent(ItemCardSkeleton).props()).toMatchObject({ rows: 5, meta: true, status: true });
  });
});
