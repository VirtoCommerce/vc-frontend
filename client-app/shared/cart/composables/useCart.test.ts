import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { AddBulkItemsCartDocument } from "@/core/api/graphql/types";
import { useShortCart } from "./useCart";

const mocks = vi.hoisted(() => ({ addBulkItems: vi.fn(), analytics: vi.fn() }));

const query = ref<{ cart: { items: object[] } }>();

vi.mock("@vue/apollo-composable", () => ({
  useApolloClient: vi.fn(),
  useMutation: (document: unknown) => ({
    mutate: document === AddBulkItemsCartDocument ? mocks.addBulkItems : vi.fn(),
    loading: ref(false),
  }),
}));

vi.mock("@/core/api/graphql", () => ({
  useGetShortCartQuery: () => ({ result: query, refetch: vi.fn(), loading: ref(false) }),
}));

vi.mock("@/core/composables/useAnalytics", () => ({ useAnalytics: () => ({ analytics: mocks.analytics }) }));

vi.mock("@/core/composables/useMutationBatcher", () => ({
  getMergeStrategyUniqueBy: vi.fn(),
  useMutationBatcher: () => ({ add: vi.fn(), overflowed: ref(false), loading: ref(false) }),
}));

vi.mock("@/core/composables/useSyncMutationBatchers", () => ({ useSyncMutationBatchers: vi.fn() }));

vi.mock("@/shared/modal", () => ({ useModal: vi.fn() }));

vi.mock("@/shared/notification", () => ({ useNotifications: vi.fn() }));

vi.mock("../components/clear-cart-modal.vue", () => ({ default: {} }));

function line(sku: string, quantity: number) {
  return { id: `line-${sku}`, sku, productId: `product-${sku}`, quantity };
}

describe("addBulkItemsToCart", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    query.value = { cart: { items: [line("OLD", 5), line("MORE", 1)] } };
  });

  it("reports what the cart took, each with the quantity added", async () => {
    mocks.addBulkItems.mockResolvedValue({
      data: { addBulkItemsCart: { cart: { items: [line("OLD", 5), line("MORE", 3), line("NEW", 4)] }, errors: [] } },
    });

    await useShortCart().addBulkItemsToCart([
      { productSku: "MORE", quantity: 2 },
      { productSku: "NEW", quantity: 4 },
    ]);

    expect(mocks.analytics).toHaveBeenCalledExactlyOnceWith(
      "addBulkItemsToCart",
      [line("MORE", 2), line("NEW", 4)],
      expect.anything(),
    );
  });

  it("reports of a product in two currencies the line that grew", async () => {
    const pointsLine = { ...line("OLD", 5), id: "line-points" };
    query.value = { cart: { items: [line("OLD", 5), pointsLine] } };
    mocks.addBulkItems.mockResolvedValue({
      data: { addBulkItemsCart: { cart: { items: [line("OLD", 9), pointsLine] }, errors: [] } },
    });

    await useShortCart().addBulkItemsToCart([{ productSku: "OLD", quantity: 4 }]);

    expect(mocks.analytics).toHaveBeenCalledExactlyOnceWith("addBulkItemsToCart", [line("OLD", 4)], expect.anything());
  });

  // As the platform refuses a configurable product added without its options.
  it("does not report a product of which the cart has as many as before, though no error names it", async () => {
    mocks.addBulkItems.mockResolvedValue({
      data: { addBulkItemsCart: { cart: query.value?.cart, errors: [] } },
    });

    await useShortCart().addBulkItemsToCart([{ productSku: "OLD", quantity: 2 }]);

    expect(mocks.addBulkItems).toHaveBeenCalledOnce();
    expect(mocks.analytics).not.toHaveBeenCalled();
  });

  it("does not report a product an error names, nor anything when nothing is answered", async () => {
    mocks.addBulkItems.mockResolvedValueOnce({
      data: {
        addBulkItemsCart: { cart: { items: [line("OLD", 7)] }, errors: [{ objectId: "OLD", errorCode: "REFUSED" }] },
      },
    });
    mocks.addBulkItems.mockResolvedValueOnce({ data: null });
    const { addBulkItemsToCart } = useShortCart();

    await addBulkItemsToCart([{ productSku: "OLD", quantity: 2 }]);
    await addBulkItemsToCart([{ productSku: "OLD", quantity: 2 }]);

    expect(mocks.analytics).not.toHaveBeenCalled();
  });
});
