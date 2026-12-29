import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { ValidationErrorObjectType } from "@/core/enums";
import { useReorderToCart } from "./useReorderToCart";
import type { ReorderLineType } from "@/core/utilities";

const mocks = vi.hoisted(() => ({
  addItemsToCart: vi.fn(),
  analytics: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
}));

const cart = ref<{ items: object[] }>();

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string, params?: unknown) => `${key}${JSON.stringify(params ?? {})}` }),
}));

vi.mock("@/core/composables/useAnalytics", () => ({ useAnalytics: () => ({ analytics: mocks.analytics }) }));

vi.mock("@/shared/cart", async () => ({
  isAddedToCart: (await vi.importActual<typeof import("@/shared/cart/utils")>("@/shared/cart/utils")).isAddedToCart,
  useShortCart: () => ({ cart, addItemsToCart: mocks.addItemsToCart, changing: ref(false) }),
}));

vi.mock("@/shared/notification", () => ({
  useNotifications: () => ({ success: mocks.success, warning: mocks.warning }),
}));

function line(productId: string, quantity: number, orderedQuantity = quantity, maxQuantity?: number): ReorderLineType {
  return {
    id: productId,
    productId,
    name: `Item ${productId}`,
    quantity,
    orderedQuantity,
    maxQuantity,
    packSize: 1,
  } as ReorderLineType;
}

/** The answer to an addition of the products "a" and "b". */
function cartWithErrors(refusedProductIds: string[] = []) {
  return {
    items: ["a", "b"].filter((id) => !refusedProductIds.includes(id)).map((productId) => ({ productId, quantity: 1 })),
    validationErrors: refusedProductIds.map((objectId) => ({
      objectId,
      objectType: ValidationErrorObjectType.CatalogProduct,
    })),
  };
}

describe("useReorderToCart", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cart.value = undefined;
  });

  it("adds every line in one request and reports how many were added", async () => {
    mocks.addItemsToCart.mockResolvedValue(cartWithErrors());
    const { addReorderLines } = useReorderToCart("group");

    const isAdded = await addReorderLines([line("a", 2), line("b", 1)], (count) => `added ${count}`);

    expect(isAdded).toBe(true);
    expect(mocks.addItemsToCart).toHaveBeenCalledWith([
      { productId: "a", quantity: 2 },
      { productId: "b", quantity: 1 },
    ]);
    expect(mocks.success).toHaveBeenCalledWith(expect.objectContaining({ text: "added 2", group: "group" }));
    expect(mocks.warning).not.toHaveBeenCalled();
  });

  it("counts a line the cart rejected as skipped, not added", async () => {
    mocks.addItemsToCart.mockResolvedValue(cartWithErrors(["b"]));
    const { addReorderLines } = useReorderToCart("group");

    await addReorderLines([line("a", 2), line("b", 1)], (count) => `added ${count}`);

    expect(mocks.success).toHaveBeenCalledWith(expect.objectContaining({ text: "added 1" }));
    expect(mocks.warning).toHaveBeenCalledWith(
      expect.objectContaining({ group: "group-skipped", text: expect.stringContaining("Item b") }),
    );
  });

  it("counts a line as skipped when the cart has no more of its product than before, though no error names it", async () => {
    cart.value = { items: [{ productId: "b", quantity: 1 }] };
    mocks.addItemsToCart.mockResolvedValue(cartWithErrors());
    const { addReorderLines } = useReorderToCart("group");

    await addReorderLines([line("a", 2), line("b", 1)], (count) => `added ${count}`);

    expect(mocks.success).toHaveBeenCalledWith(expect.objectContaining({ text: "added 1" }));
    expect(mocks.warning).toHaveBeenCalledWith(expect.objectContaining({ text: expect.stringContaining("Item b") }));
  });

  it("warns about an added line whose quantity was cut to the limits", async () => {
    mocks.addItemsToCart.mockResolvedValue(cartWithErrors());
    const { addReorderLines } = useReorderToCart("group");

    await addReorderLines([line("a", 2, 5, 2)], (count) => `added ${count}`);

    expect(mocks.warning).toHaveBeenCalledWith(
      expect.objectContaining({ group: "group-limited", text: expect.stringContaining("Item a") }),
    );
  });

  it("says nothing and returns false when the cart does not answer", async () => {
    mocks.addItemsToCart.mockResolvedValue(undefined);
    const { addReorderLines } = useReorderToCart("group");

    expect(await addReorderLines([line("a", 1)], () => "added")).toBe(false);
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it("returns false when adding fails", async () => {
    mocks.addItemsToCart.mockRejectedValue(new Error("network"));
    const { addReorderLines } = useReorderToCart("group");

    expect(await addReorderLines([line("a", 1)], () => "added")).toBe(false);
    expect(mocks.success).not.toHaveBeenCalled();
  });

  describe("analytics", () => {
    const usd = { code: "USD" };

    function pricedLine(productId: string, list: number, actual: number): ReorderLineType {
      return {
        ...line(productId, 2),
        sku: `SKU-${productId}`,
        paidPrice: { amount: 1, currency: usd },
        product: { price: { list: { amount: list, currency: usd }, actual: { amount: actual, currency: usd } } },
      } as ReorderLineType;
    }

    it("reports the lines the cart took, at today's price and what is off its list price", async () => {
      mocks.addItemsToCart.mockResolvedValue(cartWithErrors(["b"]));
      const { addReorderLines } = useReorderToCart("group");

      await addReorderLines([pricedLine("a", 10.1, 8.2), pricedLine("b", 5, 5)], String);

      expect(mocks.analytics).toHaveBeenCalledExactlyOnceWith(
        "addBulkItemsToCart",
        [
          expect.objectContaining({
            productId: "a",
            sku: "SKU-a",
            name: "Item a",
            quantity: 2,
            listPrice: { amount: 10.1, currency: usd },
            salePrice: { amount: 8.2, currency: usd },
            discountAmount: { amount: 1.9, currency: usd },
          }),
        ],
        { source_block: "reorder" },
      );
    });

    it("reports nothing when the cart took no line, or the request failed", async () => {
      const { addReorderLines } = useReorderToCart("group");

      mocks.addItemsToCart.mockResolvedValue(cartWithErrors(["a"]));
      await addReorderLines([pricedLine("a", 10, 8)], String);
      mocks.addItemsToCart.mockResolvedValue(undefined);
      await addReorderLines([pricedLine("a", 10, 8)], String);

      expect(mocks.analytics).not.toHaveBeenCalled();
    });
  });
});
