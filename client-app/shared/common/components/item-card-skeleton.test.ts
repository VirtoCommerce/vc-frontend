import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { VcItemCard } from "@/ui-kit/components/molecules";
import { TABLE_SKELETON_ROWS_SIZE } from "@/ui-kit/constants";
import ItemCardSkeleton from "./item-card-skeleton.vue";

const mountSkeleton = (props = {}) => mount(ItemCardSkeleton, { props, global: { components: { VcItemCard } } });

function countParts(props = {}) {
  const wrapper = mountSkeleton({ rows: 1, ...props });
  const count = (part: string) => wrapper.findAll(`[data-test-id="item-card-skeleton-${part}"]`).length;

  return {
    description: count("description"),
    value: count("value"),
    photo: count("photo"),
    contentButton: count("content-button"),
    meta: count("meta"),
    status: count("status"),
  };
}

describe("ItemCardSkeleton", () => {
  it("draws as many cards as the table draws rows, or as many as asked", () => {
    expect(mountSkeleton().findAllComponents(VcItemCard)).toHaveLength(TABLE_SKELETON_ROWS_SIZE);
    expect(mountSkeleton({ rows: 3 }).findAllComponents(VcItemCard)).toHaveLength(3);
  });

  it("draws only the parts the card has", () => {
    const base = { description: 1, value: 0, photo: 0, contentButton: 0, meta: 0, status: 0 };

    expect(countParts()).toEqual(base);
    expect(countParts({ descriptionLines: 0 })).toEqual({ ...base, description: 0 });
    expect(countParts({ descriptionLines: 2 })).toEqual({ ...base, description: 2 });
    expect(countParts({ value: true })).toEqual({ ...base, value: 1 });
    expect(countParts({ contentButtons: true })).toEqual({ ...base, contentButton: 2 });
    expect(countParts({ photos: true })).toEqual({ ...base, photo: 3 });
    expect(countParts({ descriptionLines: 0, photos: true })).toEqual({ ...base, description: 0, photo: 3 });
    expect(countParts({ status: true })).toEqual({ ...base, status: 1 });
    expect(countParts({ meta: true })).toEqual({ ...base, meta: 1 });
    expect(countParts({ status: true, meta: true })).toEqual({ ...base, status: 1, meta: 1 });
  });
});
