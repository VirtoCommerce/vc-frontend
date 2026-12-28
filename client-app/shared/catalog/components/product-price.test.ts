import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { PRODUCT_VARIATIONS_LAYOUT_PROPERTY_VALUES } from "@/shared/catalog/constants/product";
import InStock from "./in-stock.vue";
import ProductPrice from "./product-price.vue";
import type { Product } from "@/core/api/graphql/types";

type MoneyMockType = { amount: number; formattedAmount: string };

const mocks = vi.hoisted(() => ({
  configuredLineItem: undefined as unknown as { value: { optionsPrice?: MoneyMockType | null } | undefined },
  variationResult: undefined as unknown as { value: Product | undefined },
}));

vi.mock("@/shared/catalog/composables", () => ({
  useConfigurableProduct: () => ({ configuredLineItem: mocks.configuredLineItem, loading: ref(false) }),
  useConfigurableLineItemId: () => ({ configurableLineItemId: ref() }),
}));

vi.mock("@/shared/catalog/composables/useProductVariationProperties", () => ({
  useProductVariationProperties: () => ({ variationResult: mocks.variationResult }),
}));

vi.mock("@/shared/cart/composables", () => ({ useShortCart: () => ({ cart: ref() }) }));

vi.mock("@/shared/cart", () => ({ AddToCart: { name: "AddToCart", template: "<div><slot /></div>" } }));

vi.mock("@/shared/cart/components/add-to-cart-simple.vue", () => ({
  default: { name: "AddToCartSimple", template: "<div><slot /></div>" },
}));

vi.mock("./configuration/configuration-price-breakdown.vue", () => ({
  default: {
    name: "ConfigurationPriceBreakdown",
    props: ["basePrice", "optionsPrice", "loading"],
    template: '<div data-test-id="configuration-price-breakdown" />',
  },
}));

const LABEL = '[data-test-id="product-price-label"]';
const BREAKDOWN = '[data-test-id="configuration-price-breakdown"]';

const CONFIGURABLE = {
  id: "bike",
  isConfigurable: true,
  price: { actual: { amount: 450, formattedAmount: "$450.00" } },
} as Product;

function money(amount: number): MoneyMockType {
  return { amount, formattedAmount: `$${amount.toFixed(2)}` };
}

function mountPrice(
  props: { product?: Product; compact?: boolean; withBreakdown?: boolean; templateLayout?: string } = {},
) {
  return mount(ProductPrice, {
    props: { product: CONFIGURABLE, ...props },
    global: {
      stubs: { Price: true, InStock: true, CountInCart: true, ExtensionPoint: true },
      mocks: { $t: (key: string) => key, $canRenderExtensionPoint: () => false },
    },
  });
}

describe("ProductPrice", () => {
  beforeEach(() => {
    mocks.configuredLineItem = ref(undefined);
    mocks.variationResult = ref(undefined);
  });

  it("labels the configured price Total under the breakdown", () => {
    mocks.configuredLineItem.value = { optionsPrice: money(550) };

    const wrapper = mountPrice();

    expect(wrapper.findComponent({ name: "ConfigurationPriceBreakdown" }).props()).toEqual({
      basePrice: CONFIGURABLE.price,
      optionsPrice: money(550),
      loading: false,
    });
    expect(wrapper.get(LABEL).text()).toBe("common.labels.total");
  });

  it("keeps the Price label until the options price is known", () => {
    const wrapper = mountPrice();

    expect(wrapper.find(BREAKDOWN).exists()).toBe(false);
    expect(wrapper.get(LABEL).text()).toBe("pages.product.price_label");
  });

  it("keeps the Price label when the product has no price of its own", () => {
    mocks.configuredLineItem.value = { optionsPrice: money(550) };

    const wrapper = mountPrice({ product: { ...CONFIGURABLE, price: undefined } as unknown as Product });

    expect(wrapper.get(LABEL).text()).toBe("pages.product.price_label");
  });

  it("shows no breakdown in the compact layout unless asked to", () => {
    mocks.configuredLineItem.value = { optionsPrice: money(550) };

    expect(mountPrice({ compact: true }).get(LABEL).text()).toBe("pages.product.price_label");
    expect(mountPrice({ compact: true, withBreakdown: true }).get(LABEL).text()).toBe("common.labels.total");
  });

  it("marks low stock on the stock chip of a product and of the chosen variation", () => {
    const bolt = { ...CONFIGURABLE, id: "bolt", isConfigurable: false } as Product;
    mocks.variationResult.value = bolt;

    const product = mountPrice({ product: bolt });
    const variation = mountPrice({
      product: { ...bolt, hasVariations: true },
      templateLayout: PRODUCT_VARIATIONS_LAYOUT_PROPERTY_VALUES.b2c,
    });

    expect(product.findComponent(InStock).props("showLowStock")).toBe(true);
    expect(variation.findComponent(InStock).props("showLowStock")).toBe(true);
  });
});
