import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VcItemCard } from "@/ui-kit/components/molecules";
import WishlistCardSkeleton from "./wishlist-card-skeleton.vue";

const mocks = await vi.hoisted(async () => {
  const { ref } = await import("vue");

  return { isMobile: ref(true) };
});

vi.mock("@vueuse/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@vueuse/core")>()),
  useBreakpoints: () => ({ smaller: (name: string) => (name === "lg" ? mocks.isMobile : { value: false }) }),
}));

const countCards = () =>
  mount(WishlistCardSkeleton, { global: { components: { VcItemCard } } }).findAllComponents(VcItemCard).length;

beforeEach(() => {
  mocks.isMobile.value = true;
});

describe("WishlistCardSkeleton", () => {
  it("is one card on phones and the list row above", () => {
    expect(countCards()).toBe(1);

    mocks.isMobile.value = false;

    expect(countCards()).toBe(0);
  });
});
