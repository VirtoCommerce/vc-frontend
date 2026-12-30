import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";
import { setGlobals } from "@/core/globals";
import { createWrapperFactory } from "@/core/utilities/tests";
import { VcLineItem } from "@/ui-kit/components/molecules";
import WishlistLineItems from "./wishlist-line-items.vue";
import type { MoneyType, Product } from "@/core/api/graphql/types";
import type { PreparedLineItemType } from "@/core/types";
import type { I18n } from "@/i18n";
import CountInCart from "@/shared/catalog/components/count-in-cart.vue";
import InStock from "@/shared/catalog/components/in-stock.vue";
import ProductEyebrow from "@/shared/catalog/components/product-eyebrow.vue";

vi.mock("@/core/composables", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/composables")>()),
  useBrowserTarget: () => ({ browserTarget: ref("_self") }),
}));

vi.mock("@/core/composables/useThemeContext", () => ({
  useThemeContext: () => ({ themeContext: computed(() => ({ settings: { vendor_enabled: false } })) }),
}));

function money(amount: number): MoneyType {
  return { amount, formattedAmount: `$${amount}` } as MoneyType;
}

const SALE_PRICE = money(237);

function mountWishlistLineItems() {
  return createWrapperFactory(mount, WishlistLineItems, {
    global: {
      stubs: {
        VcLineItems: { template: "<div><slot name='line-items' /></div>" },
        VcLineItem: true,
      },
      components: { VcLineItem },
    },
  })({
    props: {
      items: [{ id: "list-item-1", name: "Product", listPrice: money(400), actualPrice: SALE_PRICE }],
      editable: false,
    },
  });
}

describe("WishlistLineItems price per item", () => {
  it("shows the sale price instead of the list price", () => {
    const lineItem = mountWishlistLineItems().findComponent({ name: "VcLineItem" });

    expect(lineItem.props("showPlacedPrice")).toBe(true);
    expect(lineItem.props("actualPrice")).toEqual(SALE_PRICE);
  });
});

describe("WishlistLineItems product parts", () => {
  setGlobals({ i18n: { global: { t: (key: string) => key, d: String, n: String } } as unknown as I18n });

  const product = {
    id: "product-1",
    brandName: "Acme",
    hasVariations: false,
    isConfigurable: false,
    properties: [
      { name: "Brand", value: "Acme" },
      { name: "Color", value: "Red" },
      { name: "Size", value: "M" },
      { name: "Weight", value: "1 kg" },
    ],
  } as Product;

  const item = {
    id: "list-item-1",
    name: "Product",
    product,
    availabilityData: { isActive: true, isAvailable: true, isBuyable: true, isInStock: true, availableQuantity: 3 },
  } as PreparedLineItemType;

  function mountRows(items: PreparedLineItemType[], props: Record<string, unknown> = {}) {
    return createWrapperFactory(mount, WishlistLineItems, {
      global: {
        stubs: {
          VcLineItems: {
            name: "VcLineItems",
            props: ["mobileView"],
            template: "<div><slot name='line-items' /></div>",
          },
          VcLineItem: {
            name: "VcLineItem",
            props: ["properties"],
            template: `<div>
              <slot name="eyebrow" />
              <div data-test-id="control"><slot /></div>
              <div v-if="$slots.status" data-test-id="status"><slot name="status" /></div>
            </div>`,
          },
          VcAddToCart: { template: "<div><slot /></div>" },
          VcProductButton: true,
          InStock: true,
          CountInCart: true,
          ProductEyebrow: true,
        },
      },
    })({ props: { items, ...props } });
  }

  it("shows the product's eyebrow over its name", () => {
    expect(mountRows([item]).getComponent(ProductEyebrow).props("product")).toEqual(product);
  });

  it("shows no eyebrow for a row without a product", () => {
    expect(
      mountRows([{ ...item, product: undefined }])
        .findComponent(ProductEyebrow)
        .exists(),
    ).toBe(false);
  });

  it("lists three properties besides the brand the eyebrow names", () => {
    const lineItem = mountRows([item]).findComponent({ name: "VcLineItem" });

    expect(lineItem.props("properties").map(({ name }: { name: string }) => name)).toEqual(["Color", "Size", "Weight"]);
  });

  it("hands a row the same properties when the list renders again", async () => {
    const wrapper = mountRows([item]);
    const properties: unknown = wrapper.getComponent({ name: "VcLineItem" }).props("properties");

    await wrapper.setProps({ pendingItems: { [item.id]: true } });

    expect(wrapper.getComponent({ name: "VcLineItem" }).props("properties")).toBe(properties);
  });

  it("flags a low stock", () => {
    expect(mountRows([item]).getComponent(InStock).props("showLowStock")).toBe(true);
  });

  it("shows compact cards on a phone", () => {
    expect(mountRows([item]).getComponent({ name: "VcLineItems" }).props("mobileView")).toBe("compact");
  });

  it("puts the stock and the cart count in the status, not under the control", () => {
    const wrapper = mountRows([item]);

    expect(wrapper.get('[data-test-id="status"]').findComponent(InStock).exists()).toBe(true);
    expect(wrapper.get('[data-test-id="status"]').findComponent(CountInCart).exists()).toBe(true);
    expect(wrapper.get('[data-test-id="control"]').findComponent(InStock).exists()).toBe(false);
  });

  it.each([
    ["a configurable product", { isConfigurable: true }, {}],
    ["a product with variations", { hasVariations: true }, {}],
    ["a deleted product", { deleted: true }, {}],
    ["a list without add to cart", {}, { editable: false, addableToCart: false }],
  ])("shows no status for %s", (_, overrides, props) => {
    const wrapper = mountRows([{ ...item, ...overrides }], props);

    expect(wrapper.find('[data-test-id="status"]').exists()).toBe(false);
  });
});
