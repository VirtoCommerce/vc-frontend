import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent } from "vue";
import OrderLinePhoto from "./order-line-photo.vue";
import OrderThumbnails from "./order-thumbnails.vue";
import type { OrderLineItemType } from "@/core/api/graphql/types";

enableAutoUnmount(afterEach);

const BadgeStub = defineComponent({ name: "VcBadge", template: "<span><slot /></span>" });

function lineItems(count: number): OrderLineItemType[] {
  return Array.from({ length: count }, (_, i) => ({ id: String(i), imageUrl: "" }) as OrderLineItemType);
}

function mountThumbnails(count: number) {
  return mount(OrderThumbnails, {
    props: { items: lineItems(count) },
    global: {
      stubs: { VcImage: true, VcBadge: BadgeStub },
      mocks: { $n: (value: number) => String(value) },
    },
  });
}

describe("OrderThumbnails", () => {
  it("shows every photo and no counter for up to three lines", () => {
    const wrapper = mountThumbnails(3);

    expect(wrapper.findAllComponents(OrderLinePhoto)).toHaveLength(3);
    expect(wrapper.findComponent(BadgeStub).exists()).toBe(false);
  });

  it("shows three photos and counts the rest on the third", () => {
    const wrapper = mountThumbnails(5);
    const photos = wrapper.findAllComponents(OrderLinePhoto);

    expect(photos).toHaveLength(3);
    expect(photos[2].findComponent(BadgeStub).text()).toBe("+2");
  });
});
