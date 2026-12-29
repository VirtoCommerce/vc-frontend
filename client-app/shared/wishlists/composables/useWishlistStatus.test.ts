import { describe, expect, it } from "vitest";
import { effectScope, nextTick, reactive, ref } from "vue";
import { useWishlistStatus } from "./useWishlistStatus";
import type { Product } from "@/core/api/graphql/types";

function createProduct(overrides: Partial<Product> = {}): Product {
  return { id: "product-1", inWishlist: false, isConfigurable: false, ...overrides } as Product;
}

/** One user of the status, as a mounted component is. */
function mountStatus(product: Parameters<typeof useWishlistStatus>[0]) {
  const scope = effectScope();
  const status = scope.run(() => useWishlistStatus(product))!;

  return { status, unmount: () => scope.stop() };
}

describe("useWishlistStatus", () => {
  it("starts from the product", () => {
    expect(mountStatus(createProduct({ inWishlist: true })).status.value).toBe(true);
    expect(mountStatus(createProduct({ inWishlist: false })).status.value).toBe(false);
  });

  it("starts off for a configurable product", () => {
    expect(mountStatus(createProduct({ inWishlist: true, isConfigurable: true })).status.value).toBe(false);
  });

  it("shares a change between everything that shows the product, through a reactive proxy too", () => {
    const product = createProduct();
    const first = mountStatus(product).status;
    const second = mountStatus(reactive(product)).status;

    first.value = true;
    expect(second.value).toBe(true);

    second.value = false;
    expect(first.value).toBe(false);
  });

  it("keeps a change for the next one to mount", () => {
    const product = createProduct();
    const first = mountStatus(product);

    first.status.value = true;
    first.unmount();

    expect(mountStatus(product).status.value).toBe(true);
  });

  it("follows the product's own value when it changes", async () => {
    const product = reactive(createProduct());
    const { status } = mountStatus(product);

    product.inWishlist = true;
    await nextTick();

    expect(status.value).toBe(true);
  });

  it("follows a value that changed while nothing showed the product", () => {
    const product = createProduct();
    mountStatus(product).unmount();

    product.inWishlist = true;

    expect(mountStatus(product).status.value).toBe(true);
  });

  it("switches with the product, and does not share between two of them", async () => {
    const product = ref(createProduct());
    const { status } = mountStatus(product);
    status.value = true;

    product.value = createProduct({ id: "product-2" });
    await nextTick();

    expect(status.value).toBe(false);
  });
});
