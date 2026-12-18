import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import WishlistProductItemSkeleton from "./wishlist-product-item-skeleton.vue";
import WishlistProductsSkeleton from "./wishlist-products-skeleton.vue";

vi.mock("@vueuse/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@vueuse/core")>()),
  useBreakpoints: () => ({ smaller: () => ref(true) }),
}));

describe("WishlistProductsSkeleton on a phone", () => {
  it("loads with the shape of the rows it waits for", () => {
    const wrapper = mount(WishlistProductsSkeleton, { props: { itemsCount: 3 } });

    expect(wrapper.findAllComponents(WishlistProductItemSkeleton)).toHaveLength(3);
  });
});
