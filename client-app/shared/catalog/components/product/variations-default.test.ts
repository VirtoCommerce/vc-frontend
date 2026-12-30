import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { createWrapperFactory } from "@/core/utilities/tests";
import { EXTENSION_NAMES } from "@/shared/common/constants";
import CountInCart from "../count-in-cart.vue";
import InStock from "../in-stock.vue";
import VariationsDefault from "./variations-default.vue";
import type { Product } from "@/core/api/graphql/types";
import AddToCartSimple from "@/shared/cart/components/add-to-cart-simple.vue";

vi.mock("@/core/composables", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/composables")>()),
  useBrowserTarget: () => ({ browserTarget: ref("_self") }),
}));

const canRenderExtensionPoint = vi.fn();

const createWrapper = createWrapperFactory(mount, VariationsDefault, {
  global: {
    directives: { trackItem: {} },
    mocks: { $cfg: { vendor_enabled: false }, $canRenderExtensionPoint: canRenderExtensionPoint },
    stubs: {
      VcLineItems: {
        name: "VcLineItems",
        props: ["mobileView"],
        template: "<div><slot name='line-items' /></div>",
      },
      VcLineItem: {
        template: `<div>
          <div data-test-id="control"><slot /></div>
          <div v-if="$slots.status" data-test-id="status"><slot name="status" /></div>
        </div>`,
      },
      ExtensionPoint: {
        name: "ExtensionPoint",
        props: ["name", "category", "product"],
        template: "<div />",
      },
      AddToCartSimple: true,
      InStock: true,
      CountInCart: true,
    },
  },
});

const variation = {
  id: "variation-1",
  code: "V-1",
  name: "Variation",
  images: [],
  properties: [],
  price: {},
  availabilityData: { isInStock: true, availableQuantity: 3 },
} as unknown as Product;

function mountVariations() {
  return createWrapper({ props: { variations: [variation], pageNumber: 1, pagesCount: 1 } });
}

describe("VariationsDefault", () => {
  beforeEach(() => {
    canRenderExtensionPoint.mockReturnValue(false);
  });

  it("shows compact cards on a phone", () => {
    expect(mountVariations().getComponent({ name: "VcLineItems" }).props("mobileView")).toBe("compact");
  });

  it("puts the stock and the cart count in the status, not under the control", () => {
    const wrapper = mountVariations();
    const status = wrapper.get('[data-test-id="status"]');

    expect(wrapper.findComponent(AddToCartSimple).exists()).toBe(true);
    expect(status.findComponent(InStock).exists()).toBe(true);
    expect(status.findComponent(CountInCart).exists()).toBe(true);
    expect(wrapper.get('[data-test-id="control"]').findComponent(InStock).exists()).toBe(false);
  });

  it("leaves the row to an extension that replaces the button", () => {
    canRenderExtensionPoint.mockReturnValue(true);

    const wrapper = mountVariations();
    const control = wrapper.get('[data-test-id="control"]');

    expect(control.getComponent({ name: "ExtensionPoint" }).props()).toEqual({
      name: EXTENSION_NAMES.productPage.variationItemButton,
      category: "productPage",
      product: variation,
    });
    expect(wrapper.findComponent(AddToCartSimple).exists()).toBe(false);
    expect(wrapper.find('[data-test-id="status"]').exists()).toBe(false);
  });
});
