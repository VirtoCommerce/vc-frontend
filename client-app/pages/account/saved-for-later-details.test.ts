import { flushPromises, shallowMount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import SavedForLaterDetails from "./saved-for-later-details.vue";
import type { LineItemType } from "@/core/api/graphql/types";

const mocks = vi.hoisted(() => ({
  moveFromSavedForLater: vi.fn(),
  trackAddItemToCart: vi.fn(),
  trackAddItemsToCart: vi.fn(),
  pushHistoricalEvent: vi.fn(),
}));

const savedForLaterList = ref({
  id: "list-1",
  items: ["1", "2"].map((n) => ({
    id: `line-${n}`,
    productId: `product-${n}`,
    sku: `SKU-${n}`,
    quantity: 1,
    product: { id: `product-${n}` },
  })),
});

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn() }),
  onBeforeRouteLeave: vi.fn(),
  onBeforeRouteUpdate: vi.fn(),
}));

vi.mock("@vueuse/core", () => ({
  breakpointsTailwind: {},
  useBreakpoints: () => ({ smaller: () => ref(false) }),
}));

vi.mock("@/core/api/graphql/account", () => ({ updateWishlistItems: vi.fn() }));

vi.mock("@/core/composables", () => ({
  useAnalytics: () => ({ analytics: vi.fn() }),
  useHistoricalEvents: () => ({ pushHistoricalEvent: mocks.pushHistoricalEvent }),
  usePageHead: vi.fn(),
}));

vi.mock("@/core/composables/useAnalyticsUtils", () => ({
  useAnalyticsUtils: () => ({
    trackAddItemToCart: mocks.trackAddItemToCart,
    trackAddItemsToCart: mocks.trackAddItemsToCart,
  }),
}));

vi.mock("@/core/utilities", () => ({
  getProductListIndex: vi.fn(),
  prepareLineItem: (item: LineItemType) => ({ ...item }),
  Logger: { error: vi.fn() },
}));

vi.mock("@/shared/broadcast", () => ({ dataChangedEvent: "dataChanged", useBroadcast: () => ({ emit: vi.fn() }) }));

vi.mock("@/shared/cart", () => ({
  getItemsForAddBulkItemsToCartResultsModal: vi.fn(),
  useShortCart: () => ({
    loading: ref(false),
    changing: ref(false),
    cart: ref({ id: "cart-1", items: [] }),
    refetch: vi.fn(),
    changeItemQuantity: vi.fn(),
    createCartFromWishlist: vi.fn(),
    createCartFromWishlistLoading: ref(false),
  }),
}));

vi.mock("@/shared/cart/composables/useSaveForLater", () => ({
  useSavedForLater: () => ({
    savedForLaterList,
    loading: ref(false),
    getSavedForLater: vi.fn(),
    moveFromSavedForLater: mocks.moveFromSavedForLater,
  }),
}));

vi.mock("@/shared/cart/components/add-bulk-items-to-cart-results-modal.vue", () => ({ default: {} }));

vi.mock("@/shared/common", () => ({ SaveChangesModal: {} }));

vi.mock("@/shared/layout", () => ({ BackButtonInHeader: {} }));

vi.mock("@/shared/modal", () => ({ useModal: () => ({ openModal: vi.fn() }) }));

vi.mock("@/shared/wishlists", () => ({
  DeleteWishlistProductModal: {},
  WishlistLineItems: { name: "WishlistLineItems", props: ["items"], emits: ["update:cartItem"], template: "<div />" },
  WishlistProductsSkeleton: {},
}));

async function mountPage() {
  const wrapper = shallowMount(SavedForLaterDetails, {
    global: {
      mocks: { $t: (key: string) => key },
      stubs: {
        VcWidget: { template: "<div><slot /></div>" },
        VcButton: { template: "<button><slot /></button>" },
      },
    },
  });
  await flushPromises();

  const lineItems = wrapper.getComponent({ name: "WishlistLineItems" });

  return {
    addFirst: async () => {
      lineItems.vm.$emit("update:cartItem", { productId: "product-1" }, 4);
      await flushPromises();
    },
    addAll: async () => {
      await wrapper.get("[data-test-id='add-all-to-cart-button']").trigger("click");
      await flushPromises();
    },
    shownIds: () => (lineItems.props("items") as LineItemType[]).map(({ id }) => id),
  };
}

describe("SavedForLaterDetails", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reports a product moved to the cart and takes it off the page", async () => {
    mocks.moveFromSavedForLater.mockResolvedValue(true);
    const { addFirst, shownIds } = await mountPage();

    await addFirst();

    expect(mocks.moveFromSavedForLater).toHaveBeenCalledExactlyOnceWith("cart-1", ["line-1"]);
    expect(mocks.trackAddItemToCart).toHaveBeenCalledExactlyOnceWith({ id: "product-1" }, 4);
    expect(mocks.pushHistoricalEvent).toHaveBeenCalledWith({ eventType: "addToCart", productId: "product-1" });
    expect(shownIds()).toEqual(["line-2"]);
  });

  it("does not report a product that was not moved, and keeps it on the page", async () => {
    mocks.moveFromSavedForLater.mockResolvedValue(false);
    const { addFirst, shownIds } = await mountPage();

    await addFirst();

    expect(mocks.moveFromSavedForLater).toHaveBeenCalledOnce();
    expect(mocks.trackAddItemToCart).not.toHaveBeenCalled();
    expect(mocks.pushHistoricalEvent).not.toHaveBeenCalled();
    expect(shownIds()).toEqual(["line-1", "line-2"]);
  });

  it("reports the whole list once it is moved", async () => {
    mocks.moveFromSavedForLater.mockResolvedValue(true);
    const { addAll } = await mountPage();

    await addAll();

    expect(mocks.trackAddItemsToCart).toHaveBeenCalledExactlyOnceWith([{ id: "product-1" }, { id: "product-2" }]);
    expect(mocks.pushHistoricalEvent).toHaveBeenCalledWith({
      eventType: "addToCart",
      productIds: ["product-1", "product-2"],
    });
  });

  it("does not report the list when it was not moved", async () => {
    mocks.moveFromSavedForLater.mockResolvedValue(false);
    const { addAll } = await mountPage();

    await addAll();

    expect(mocks.moveFromSavedForLater).toHaveBeenCalledOnce();
    expect(mocks.trackAddItemsToCart).not.toHaveBeenCalled();
    expect(mocks.pushHistoricalEvent).not.toHaveBeenCalled();
  });
});
