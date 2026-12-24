import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import AddToCartSkuErrorsModal from "./add-to-cart-sku-errors-modal.vue";
import type { DuplicateSkuProductType } from "../types";
import type { OutputBulkItemType } from "@/shared/cart";

const mocks = vi.hoisted(() => ({ addItemsToCart: vi.fn(), trackAddItemToCart: vi.fn() }));

const cart = ref<{ items: object[] }>();

const products = [
  { id: "product-1", code: "SKU-1", name: "Bolt" },
  { id: "product-2", code: "SKU-1", name: "Another bolt" },
  { id: "product-3", code: "SKU-2", name: "Nut" },
];

vi.mock("@/core/composables", () => ({ useErrorsTranslator: () => ({ translate: vi.fn() }) }));

vi.mock("@/core/composables/useAnalyticsUtils", () => ({
  useAnalyticsUtils: () => ({ trackAddItemToCart: mocks.trackAddItemToCart }),
}));

vi.mock("@/shared/cart", async () => ({
  isAddedToCart: (await vi.importActual<typeof import("@/shared/cart/utils")>("@/shared/cart/utils")).isAddedToCart,
  useShortCart: () => ({ cart, addItemsToCart: mocks.addItemsToCart }),
}));

vi.mock("@/shared/catalog", () => ({ useProducts: () => ({ products: ref(products), fetchProducts: vi.fn() }) }));

function duplicate(productSku: string, quantity: number, productIds: string): OutputBulkItemType {
  return {
    productSku,
    quantity,
    errors: [{ errorCode: "PRODUCT_DUPLICATE_SKU", errorParameters: [{ key: "productIds", value: productIds }] }],
  };
}

/** Picks a product for every ambiguous SKU and adds them. */
async function addPicked(productIds: string[]) {
  const wrapper = mount(AddToCartSkuErrorsModal, {
    props: { errorItems: [duplicate("SKU-1", 3, "product-1,product-2"), duplicate("SKU-2", 1, "product-3")] },
    global: {
      stubs: {
        VcModal: { template: "<div><slot /><slot name='actions' /></div>" },
        VcSelect: { name: "VcSelect", props: ["modelValue", "items"], template: "<div />" },
        VcButton: { name: "VcButton", template: "<button><slot /></button>" },
      },
      mocks: { $t: (key: string) => key },
    },
  });
  await flushPromises();

  wrapper.findAllComponents({ name: "VcSelect" }).forEach((select, index) => {
    select.vm.$emit("update:modelValue", productIds[index] satisfies DuplicateSkuProductType["productId"]);
  });
  await nextTick();
  await wrapper.find("button").trigger("click");
  await flushPromises();

  return wrapper;
}

describe("AddToCartSkuErrorsModal", () => {
  beforeEach(() => {
    mocks.addItemsToCart.mockReset();
    mocks.trackAddItemToCart.mockReset();
    cart.value = undefined;
  });

  it("reports the products picked, with their quantities", async () => {
    mocks.addItemsToCart.mockResolvedValue({
      items: [
        { productId: "product-2", quantity: 3 },
        { productId: "product-3", quantity: 1 },
      ],
      validationErrors: [],
    });

    const wrapper = await addPicked(["product-2", "product-3"]);

    expect(mocks.trackAddItemToCart.mock.calls).toEqual([
      [products[1], 3],
      [products[2], 1],
    ]);
    expect(wrapper.emitted("confirm")).toHaveLength(1);
  });

  it("does not report a product the cart refused", async () => {
    mocks.addItemsToCart.mockResolvedValue({
      items: [{ productId: "product-3", quantity: 1 }],
      validationErrors: [{ objectType: "CatalogProduct", objectId: "product-2" }],
    });

    const wrapper = await addPicked(["product-2", "product-3"]);

    expect(mocks.trackAddItemToCart.mock.calls).toEqual([[products[2], 1]]);
    expect(wrapper.emitted("confirm")).toBeUndefined();
  });

  it("does not report a product of which the cart has as many as before", async () => {
    cart.value = { items: [{ productId: "product-2", quantity: 5 }] };
    mocks.addItemsToCart.mockResolvedValue({
      items: [
        { productId: "product-2", quantity: 5 },
        { productId: "product-3", quantity: 1 },
      ],
      validationErrors: [{ objectType: "LineItem" }],
    });

    await addPicked(["product-2", "product-3"]);

    expect(mocks.trackAddItemToCart.mock.calls).toEqual([[products[2], 1]]);
  });
});
