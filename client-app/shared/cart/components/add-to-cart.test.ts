import { flushPromises, shallowMount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import AddToCart from "./add-to-cart.vue";
import type { Product } from "@/core/api/graphql/types";
import QuantityControl from "@/shared/common/components/quantity-control.vue";

const cart = ref<{ items: object[] }>({ items: [] });

const mocks = vi.hoisted(() => ({
  addToCart: vi.fn(),
  trackAddItemToCart: vi.fn(),
  pushHistoricalEvent: vi.fn(),
  markConfigurationAsSaved: vi.fn(),
}));

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));

vi.mock("vue-router", () => ({ useRoute: () => ({ query: {} }), useRouter: () => ({ replace: vi.fn() }) }));

vi.mock("@/core/composables", () => ({
  useErrorsTranslator: () => ({ translate: vi.fn() }),
  useHistoricalEvents: () => ({ pushHistoricalEvent: mocks.pushHistoricalEvent }),
}));

vi.mock("@/core/composables/useAnalyticsUtils", () => ({
  useAnalyticsUtils: () => ({ trackAddItemToCart: mocks.trackAddItemToCart }),
}));

vi.mock("@/core/composables/useThemeContext", () => ({
  useThemeContext: () => ({ themeContext: ref({ settings: { product_quantity_control: "button" } }) }),
}));

vi.mock("@/core/utilities", () => ({ Logger: { error: vi.fn() } }));

vi.mock("@/shared/cart/composables", () => ({
  useShortCart: () => ({
    cart,
    addToCart: mocks.addToCart,
    changeItemQuantityBatched: vi.fn(),
    addToCartLoading: ref(false),
    changeItemQuantityBatchedOverflowed: ref(false),
  }),
}));

vi.mock("@/shared/catalog/composables", () => ({
  useConfigurableLineItemId: () => ({ configurableLineItemId: ref(undefined) }),
  useConfigurableProduct: () => ({
    selectedConfigurationInput: ref([]),
    changeCartConfiguredItem: vi.fn(),
    markConfigurationAsSaved: mocks.markConfigurationAsSaved,
    validateSections: () => true,
    configuredLineItem: ref({ listPrice: { amount: 12 }, salePrice: { amount: 9 } }),
    isRequiredConfigurationComplete: ref(true),
    loading: ref(false),
  }),
}));

vi.mock("@/shared/notification", () => ({ useNotifications: () => ({ error: vi.fn() }) }));

const taken = {
  items: [{ id: "line-1", productId: "product-1", sku: "SKU-1", quantity: 1 }],
  validationErrors: [],
};

function mountFor(isConfigurable: boolean) {
  const product = {
    id: "product-1",
    isConfigurable,
    availabilityData: { isAvailable: true, isBuyable: true, availableQuantity: 10 },
  } as unknown as Product;
  const wrapper = shallowMount(AddToCart, {
    props: { product },
    global: {
      mocks: { $cfg: { product_quantity_control: "button" } },
      stubs: { VcButton: { name: "VcButton", template: "<button><slot /></button>" } },
    },
  });

  return { product, wrapper };
}

describe("AddToCart", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cart.value = { items: [] };
  });

  describe("an ordinary product", () => {
    async function add() {
      const { product, wrapper } = mountFor(false);
      const control = wrapper.getComponent(QuantityControl);

      control.vm.$emit("update:modelValue", 3);
      control.vm.$emit("update:cartItemQuantity", 3);
      await flushPromises();

      return product;
    }

    it("is reported when the cart took it", async () => {
      mocks.addToCart.mockResolvedValue(taken);

      const product = await add();

      expect(mocks.trackAddItemToCart).toHaveBeenCalledExactlyOnceWith(product, 3);
      expect(mocks.pushHistoricalEvent).toHaveBeenCalledWith({ eventType: "addToCart", productId: "product-1" });
    });

    it.each([
      ["refused it", { items: [], validationErrors: [{ objectType: "CatalogProduct", objectId: "product-1" }] }],
      ["did not answer", undefined],
    ])("is not reported when the cart %s", async (_outcome, updatedCart) => {
      mocks.addToCart.mockResolvedValue(updatedCart);

      await add();

      expect(mocks.addToCart).toHaveBeenCalledOnce();
      expect(mocks.trackAddItemToCart).not.toHaveBeenCalled();
      expect(mocks.pushHistoricalEvent).not.toHaveBeenCalled();
    });
  });

  describe("a configurable product", () => {
    async function add() {
      const { product, wrapper } = mountFor(true);

      await wrapper.get("button").trigger("click");
      await flushPromises();

      return product;
    }

    it("is reported at the price of its configuration, which is saved by then, when the cart took it", async () => {
      mocks.addToCart.mockResolvedValue(taken);

      const product = await add();

      expect(mocks.trackAddItemToCart).toHaveBeenCalledExactlyOnceWith(product, 1, {
        configuredPrice: { list: 12, actual: 9 },
      });
      expect(mocks.pushHistoricalEvent).toHaveBeenCalledWith({ eventType: "addToCart", productId: "product-1" });
      expect(mocks.markConfigurationAsSaved).toHaveBeenCalledOnce();
    });

    it("is not reported when the cart refused it and has only the configuration it had", async () => {
      cart.value = { items: taken.items };
      mocks.addToCart.mockResolvedValue({ ...taken, validationErrors: [{ objectType: "LineItem" }] });

      await add();

      expect(mocks.addToCart).toHaveBeenCalledOnce();
      expect(mocks.trackAddItemToCart).not.toHaveBeenCalled();
      expect(mocks.markConfigurationAsSaved).not.toHaveBeenCalled();
    });

    it.each([
      ["refused its configuration", { items: [], validationErrors: [{ objectType: "LineItem" }] }],
      ["did not answer", undefined],
    ])("is neither reported nor taken for saved when the cart %s", async (_outcome, updatedCart) => {
      mocks.addToCart.mockResolvedValue(updatedCart);

      await add();

      expect(mocks.addToCart).toHaveBeenCalledOnce();
      expect(mocks.trackAddItemToCart).not.toHaveBeenCalled();
      expect(mocks.pushHistoricalEvent).not.toHaveBeenCalled();
      expect(mocks.markConfigurationAsSaved).not.toHaveBeenCalled();
    });
  });
});
