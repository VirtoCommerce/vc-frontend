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

const line = { id: "line-1", productId: "product-1", sku: "SKU-1", quantity: 2, currencyCode: "USD" };

const product = {
  id: "product-1",
  code: "SKU-1",
  price: { currency: "USD" },
  availabilityData: { isAvailable: true, isBuyable: true, availableQuantity: 10 },
} as unknown as Product;

/** The cart as the platform answers it, with that many of the product. */
function answerWith(quantity: number): void {
  const items = quantity ? [{ ...line, quantity }] : [];

  mocks.updateItemCartQuantity.mockResolvedValue({ data: { updateCartQuantity: { items } } });
}

/** As the platform's queue does with quick changes: the cart shows each at once, and one answer comes to them all. */
function holdAnswers(): { answer: (quantity: number) => Promise<void> } {
  let waiting: ((result: object) => void)[] = [];

  mocks.updateItemCartQuantity.mockImplementation((productId: string, quantity: number) => {
    cart.value = { items: quantity ? [{ ...line, id: "optimistic", sku: "", productId, quantity }] : [] };

    return new Promise((resolve) => {
      waiting.push(resolve);
    });
  });

  return {
    answer: async (quantity) => {
      const items = quantity ? [{ ...line, quantity }] : [];
      const answered = waiting;

      waiting = [];
      cart.value = { items };
      answered.forEach((resolve) => resolve({ data: { updateCartQuantity: { items } } }));
      await flushPromises();
    },
  };
}

function mountControl() {
  const wrapper = shallowMount(AddToCartSimple, {
    props: { product },
    global: { mocks: { $cfg: { product_quantity_control: "stepper" } } },
  });
  const control = wrapper.getComponent(QuantityControl);

  return {
    wrapper,
    enter: async (quantity: number) => {
      control.vm.$emit("update:modelValue", quantity);
      control.vm.$emit("update:cartItemQuantity", quantity);
      await flushPromises();
    },
  };
}

async function enterQuantity(quantity: number): Promise<void> {
  await mountControl().enter(quantity);
}

describe("AddToCartSimple", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cart.value = { items: [] };
  });

  it("reports a product added to the cart", async () => {
    answerWith(3);

    await enterQuantity(3);

    expect(mocks.trackAddItemToCart).toHaveBeenCalledExactlyOnceWith(product, 3);
    expect(mocks.pushHistoricalEvent).toHaveBeenCalledWith({ eventType: "addToCart", productId: "product-1" });
    expect(mocks.analytics).not.toHaveBeenCalled();
  });

  it("reports the changed quantity of a product in the cart", async () => {
    cart.value = { items: [line] };
    answerWith(0);

    await enterQuantity(0);

    expect(mocks.analytics).toHaveBeenCalledExactlyOnceWith("updateCartItem", "SKU-1", 0, 2);
    expect(mocks.trackAddItemToCart).not.toHaveBeenCalled();
  });

  it.each([
    ["none of a product was added", 0, 0],
    ["the cart did not take a product", 3, 0],
    ["the cart answered nothing", 3, undefined],
  ])("reports nothing when %s", async (_case, quantity, answered) => {
    if (answered === undefined) {
      mocks.updateItemCartQuantity.mockResolvedValue({});
    } else {
      answerWith(answered);
    }

    await enterQuantity(quantity);

    expect(mocks.updateItemCartQuantity).toHaveBeenCalledOnce();
    expect(mocks.trackAddItemToCart).not.toHaveBeenCalled();
    expect(mocks.pushHistoricalEvent).not.toHaveBeenCalled();
  });

  it("reports nothing when the cart kept the quantity it had", async () => {
    cart.value = { items: [line] };
    answerWith(line.quantity);

    await enterQuantity(5);

    expect(mocks.updateItemCartQuantity).toHaveBeenCalledOnce();
    expect(mocks.analytics).not.toHaveBeenCalled();
    expect(mocks.trackAddItemToCart).not.toHaveBeenCalled();
  });

  describe("with quick changes that share an answer", () => {
    it("reports one addition, of what the cart took", async () => {
      const { answer } = holdAnswers();
      const { enter } = mountControl();

      await enter(1);
      await enter(2);
      await enter(3);
      await answer(3);

      expect(mocks.updateItemCartQuantity).toHaveBeenCalledTimes(3);
      expect(mocks.trackAddItemToCart).toHaveBeenCalledExactlyOnceWith(product, 3);
      expect(mocks.pushHistoricalEvent).toHaveBeenCalledOnce();
      expect(mocks.analytics).not.toHaveBeenCalled();
    });

    it("reports one change from what the cart had before the first of them", async () => {
      const { answer } = holdAnswers();
      cart.value = { items: [line] };
      const { enter } = mountControl();

      await enter(3);
      await enter(4);
      await answer(4);

      expect(mocks.analytics).toHaveBeenCalledExactlyOnceWith("updateCartItem", "SKU-1", 4, 2);
    });

    it.each([
      ["the cart refused them", [line], [5, 6], line.quantity],
      ["the last one took the product off again", [], [1, 0], 0],
    ])("reports nothing when %s", async (_case, items, quantities, answered) => {
      const { answer } = holdAnswers();
      cart.value = { items };
      const { enter } = mountControl();

      await enter(quantities[0]);
      await enter(quantities[1]);
      await answer(answered);

      expect(mocks.updateItemCartQuantity).toHaveBeenCalledTimes(2);
      expect(mocks.trackAddItemToCart).not.toHaveBeenCalled();
      expect(mocks.analytics).not.toHaveBeenCalled();
    });

    it("compares one made while a request is under way with the answer to that request", async () => {
      const queue = holdAnswers();
      const { enter } = mountControl();
      await enter(2);
      const underWay = queue.answer;
      const { answer } = holdAnswers();

      await enter(4);
      await underWay(2);
      await answer(4);

      expect(mocks.trackAddItemToCart).toHaveBeenCalledExactlyOnceWith(product, 2);
      expect(mocks.analytics).toHaveBeenCalledExactlyOnceWith("updateCartItem", "SKU-1", 4, 2);
    });
  });

  it("compares a change made after the answer with the cart, which may have changed elsewhere", async () => {
    const { answer } = holdAnswers();
    const { enter } = mountControl();
    await enter(2);
    await answer(2);
    vi.clearAllMocks();
    cart.value = { items: [{ ...line, quantity: 7 }] };

    await enter(8);
    await answer(8);

    expect(mocks.analytics).toHaveBeenCalledExactlyOnceWith("updateCartItem", "SKU-1", 8, 7);
  });

  it("reports the product it added when the page shows another by the time of the answer", async () => {
    const { answer } = holdAnswers();
    const { enter, wrapper } = mountControl();
    await enter(3);

    await wrapper.setProps({ product: { ...product, id: "product-2" } });
    await answer(3);

    expect(mocks.trackAddItemToCart).toHaveBeenCalledExactlyOnceWith(product, 3);
  });

  it("reports nothing when the request failed", async () => {
    mocks.updateItemCartQuantity.mockRejectedValue(new Error("offline"));

    await enterQuantity(3);

    expect(mocks.trackAddItemToCart).not.toHaveBeenCalled();
    expect(mocks.pushHistoricalEvent).not.toHaveBeenCalled();
    expect(mocks.analytics).not.toHaveBeenCalled();
  });
});
