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

  it("stands every row in one box inside the root, whose width the rows are measured against", () => {
    const wrapper = mount(WishlistProductsSkeleton, { props: { itemsCount: 2 } });
    const rows = wrapper.findAllComponents(WishlistProductItemSkeleton);

    const box = wrapper.get(".wishlist-products-skeleton__container").element;

    expect(box.parentElement).toBe(wrapper.element);
    expect(rows).toHaveLength(2);
    expect(rows.every((row) => row.element.parentElement === box)).toBe(true);
  });
});
