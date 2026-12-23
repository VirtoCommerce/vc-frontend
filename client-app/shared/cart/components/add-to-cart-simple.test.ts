import { flushPromises, shallowMount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import AddToCartSimple from "./add-to-cart-simple.vue";
import type { Product, ShortCartFragment } from "@/core/api/graphql/types";
import QuantityControl from "@/shared/common/components/quantity-control.vue";

const mocks = vi.hoisted(() => ({
  updateItemCartQuantity: vi.fn(),
  analytics: vi.fn(),
  trackAddItemToCart: vi.fn(),
  pushHistoricalEvent: vi.fn(),
}));

const cart = ref<Pick<ShortCartFragment, "items">>();

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));

vi.mock("@/core/composables", () => ({
  useHistoricalEvents: () => ({ pushHistoricalEvent: mocks.pushHistoricalEvent }),
}));

vi.mock("@/core/composables/useAnalytics", () => ({ useAnalytics: () => ({ analytics: mocks.analytics }) }));

vi.mock("@/core/composables/useAnalyticsUtils", () => ({
  useAnalyticsUtils: () => ({ trackAddItemToCart: mocks.trackAddItemToCart }),
}));

vi.mock("@/core/composables/useThemeContext", () => ({
  useThemeContext: () => ({ themeContext: ref({ settings: { product_quantity_control: "stepper" } }) }),
}));

vi.mock("@/core/utilities", () => ({ Logger: { error: vi.fn() } }));

vi.mock("@/shared/cart/composables", () => ({
  useShortCart: () => ({ cart, updateItemCartQuantity: mocks.updateItemCartQuantity }),
}));

const product = {
  id: "product-1",
  code: "SKU-1",
  price: { currency: "USD" },
  availabilityData: { isAvailable: true, isBuyable: true, availableQuantity: 10 },
} as unknown as Product;

async function enterQuantity(quantity: number): Promise<void> {
  const wrapper = shallowMount(AddToCartSimple, {
    props: { product },
    global: { mocks: { $cfg: { product_quantity_control: "stepper" } } },
  });
  const control = wrapper.getComponent(QuantityControl);

  control.vm.$emit("update:modelValue", quantity);
  control.vm.$emit("update:cartItemQuantity", quantity);
  await flushPromises();
}

describe("AddToCartSimple", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updateItemCartQuantity.mockResolvedValue({});
    cart.value = { items: [] };
  });

  it("reports a product added to the cart", async () => {
    await enterQuantity(3);

    expect(mocks.trackAddItemToCart).toHaveBeenCalledExactlyOnceWith(product, 3);
    expect(mocks.pushHistoricalEvent).toHaveBeenCalledWith({ eventType: "addToCart", productId: "product-1" });
    expect(mocks.analytics).not.toHaveBeenCalled();
  });

  it("reports the changed quantity of a product in the cart", async () => {
    cart.value = {
      items: [{ id: "line-1", productId: "product-1", sku: "SKU-1", quantity: 2, currencyCode: "USD" }],
    };

    await enterQuantity(0);

    expect(mocks.analytics).toHaveBeenCalledExactlyOnceWith("updateCartItem", "SKU-1", 0, 2);
    expect(mocks.trackAddItemToCart).not.toHaveBeenCalled();
  });

  it("reports nothing when none of a product was added", async () => {
    await enterQuantity(0);

    expect(mocks.updateItemCartQuantity).toHaveBeenCalledOnce();
    expect(mocks.trackAddItemToCart).not.toHaveBeenCalled();
    expect(mocks.pushHistoricalEvent).not.toHaveBeenCalled();
  });

  it("reports nothing when the request failed", async () => {
    mocks.updateItemCartQuantity.mockRejectedValue(new Error("offline"));

    await enterQuantity(3);

    expect(mocks.trackAddItemToCart).not.toHaveBeenCalled();
    expect(mocks.pushHistoricalEvent).not.toHaveBeenCalled();
    expect(mocks.analytics).not.toHaveBeenCalled();
  });
});
