import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import LinkCart from "./link-cart.vue";

vi.mock("@/shared/cart", async () => {
  const { ref } = await import("vue");
  return { useShortCart: () => ({ cart: ref({ itemsQuantity: 3 }) }) };
});

const MobileMenuLink = defineComponent({
  name: "MobileMenuLink",

  props: {
    link: { type: Object, required: true },
    count: { type: Number, default: undefined },
    size: { type: String, default: undefined },
  },

  template: `<a :data-size="size">{{ link.title }}:{{ count }}</a>`,
});

enableAutoUnmount(afterEach);

describe("LinkCart", () => {
  it("is a row of the menu's outline: the large size, with the cart's count", () => {
    const wrapper = mount(LinkCart, {
      props: { item: { id: "cart", title: "Cart", route: "/cart" } },
      global: { stubs: { MobileMenuLink } },
    });

    expect(wrapper.get("a").attributes("data-size")).toBe("lg");
    expect(wrapper.text()).toBe("Cart:3");
  });
});
