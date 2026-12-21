import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import WishlistProductItemSkeleton from "./wishlist-product-item-skeleton.vue";
import WishlistProductsSkeleton from "./wishlist-products-skeleton.vue";

describe("WishlistProductsSkeleton", () => {
  it("loads with one list row per item it waits for", async () => {
    const wrapper = mount(WishlistProductsSkeleton, { props: { itemsCount: 3 } });

    expect(wrapper.findAllComponents(WishlistProductItemSkeleton)).toHaveLength(3);

    await wrapper.setProps({ itemsCount: 5 });

    expect(wrapper.findAllComponents(WishlistProductItemSkeleton)).toHaveLength(5);
  });

  it("stands every row in the list's own box, the one that lays the rows out", () => {
    const wrapper = mount(WishlistProductsSkeleton, { props: { itemsCount: 2 } });
    const rows = wrapper.findAll(".wishlist-products-skeleton > .wishlist-products-skeleton__item");

    expect(rows).toHaveLength(2);
    expect(rows.every((row) => row.classes("wishlist-product-item-skeleton"))).toBe(true);
  });
});
