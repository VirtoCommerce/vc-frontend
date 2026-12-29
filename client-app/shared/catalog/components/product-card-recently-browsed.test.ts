import { flushPromises, shallowMount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import ProductCardRecentlyBrowsed from "./product-card-recently-browsed.vue";
import type { Product } from "@/core/api/graphql/types";
import QuantityControl from "@/shared/common/components/quantity-control.vue";

const mocks = vi.hoisted(() => ({
  addToCart: vi.fn(),
  trackAddItemToCart: vi.fn(),
  pushHistoricalEvent: vi.fn(),
}));

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));

vi.mock("@/core/composables", () => ({
  useBrowserTarget: () => ({ browserTarget: ref("_self") }),
  useHistoricalEvents: () => ({ pushHistoricalEvent: mocks.pushHistoricalEvent }),
  useThemeContext: () => ({ themeContext: ref({ settings: { product_quantity_control: "button" } }) }),
}));

vi.mock("@/core/composables/useAnalyticsUtils", () => ({
  useAnalyticsUtils: () => ({ trackAddItemToCart: mocks.trackAddItemToCart }),
}));

vi.mock("@/core/utilities", () => ({ getProductRoute: vi.fn() }));

vi.mock("@/shared/cart", async () => ({
  isAddedToCart: (await vi.importActual<typeof import("@/shared/cart/utils")>("@/shared/cart/utils")).isAddedToCart,
  useShortCart: () => ({
    cart: ref({ items: [] }),
    addToCart: mocks.addToCart,
    changeItemQuantityBatched: vi.fn(),
    changing: ref(false),
    addToCartLoading: ref(false),
    changeItemQuantityBatchedOverflowed: ref(false),
  }),
}));

const product = {
  id: "product-1",
  hasVariations: false,
  isConfigurable: false,
  availabilityData: { isAvailable: true, isBuyable: true },
} as unknown as Product;

async function add(quantity: number): Promise<void> {
  const wrapper = shallowMount(ProductCardRecentlyBrowsed, {
    props: { product },
    global: {
      directives: { trackItem: {} },
      mocks: { $cfg: { product_quantity_control: "button" }, $t: (key: string) => key },
      stubs: { VcProductCard: { template: "<div><slot /></div>" } },
    },
  });

  wrapper.getComponent(QuantityControl).vm.$emit("update:cartItemQuantity", quantity);
  await flushPromises();
}

describe("ProductCardRecentlyBrowsed", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reports a product the cart took, with the block it was added from", async () => {
    mocks.addToCart.mockResolvedValue({ items: [{ productId: "product-1", quantity: 2 }], validationErrors: [] });

    await add(2);

    expect(mocks.trackAddItemToCart).toHaveBeenCalledExactlyOnceWith(product, 2, { source_block: "recently-browsed" });
    expect(mocks.pushHistoricalEvent).toHaveBeenCalledWith({ eventType: "addToCart", productId: "product-1" });
  });

  it.each([
    ["refused", { items: [], validationErrors: [{ objectType: "CatalogProduct", objectId: "product-1" }] }],
    ["did not answer for", undefined],
  ])("does not report a product the cart %s", async (_outcome, updatedCart) => {
    mocks.addToCart.mockResolvedValue(updatedCart);

    await add(2);

    expect(mocks.addToCart).toHaveBeenCalledExactlyOnceWith("product-1", 2);
    expect(mocks.trackAddItemToCart).not.toHaveBeenCalled();
    expect(mocks.pushHistoricalEvent).not.toHaveBeenCalled();
  });
});
