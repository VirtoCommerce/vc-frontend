import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VcItemCard } from "@/ui-kit/components/molecules";
import CouponItemSkeleton from "./coupon-item-skeleton.vue";

const mocks = await vi.hoisted(async () => {
  const { ref } = await import("vue");

  return { isMobile: ref(true) };
});

vi.mock("@vueuse/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@vueuse/core")>()),
  useBreakpoints: () => ({ smaller: (name: string) => (name === "lg" ? mocks.isMobile : { value: false }) }),
}));

const mountSkeleton = (props = {}, attrs = {}) =>
  mount(CouponItemSkeleton, {
    props,
    attrs,
    global: { components: { VcItemCard }, stubs: { VcWidget: true } },
  });

const isCard = (compact = false) => mountSkeleton({ compact }).findComponent(VcItemCard).exists();

beforeEach(() => {
  mocks.isMobile.value = true;
});

describe("CouponItemSkeleton", () => {
  it("is a card exactly where CouponItem is one: on phones, unless compact", () => {
    expect(isCard()).toBe(true);
    expect(isCard(true)).toBe(false);

    mocks.isMobile.value = false;

    expect(isCard()).toBe(false);
  });

  it("keeps its own class and takes the caller's one on phones", () => {
    expect(mountSkeleton({}, { class: "caller" }).classes()).toEqual(["coupon-item-skeleton", "caller"]);
  });
});
