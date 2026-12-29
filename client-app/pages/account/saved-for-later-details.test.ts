import { flushPromises, shallowMount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import SavedForLaterDetails from "./saved-for-later-details.vue";
import type { LineItemType, ShortCartFragment } from "@/core/api/graphql/types";

const mocks = vi.hoisted(() => ({
  moveFromSavedForLater: vi.fn(),
  trackAddItemToCart: vi.fn(),
  trackAddItemsToCart: vi.fn(),
  pushHistoricalEvent: vi.fn(),
  openModal: vi.fn(),
}));

const cart = ref<Pick<ShortCartFragment, "id" | "items">>();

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

vi.mock("@/shared/cart", async () => ({
  ...(await vi.importActual<typeof import("@/shared/cart/utils")>("@/shared/cart/utils")),
  useShortCart: () => ({
    loading: ref(false),
    changing: ref(false),
    cart,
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

vi.mock("@/shared/modal", () => ({ useModal: () => ({ openModal: mocks.openModal }) }));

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

function cartWith(quantities: Record<string, number>): ShortCartFragment {
  const items = Object.entries(quantities).map(([productId, quantity]) => ({ productId, quantity }));

  return { id: "cart-1", items, validationErrors: [] } as unknown as ShortCartFragment;
}

/** The lines the platform moves, each with the quantity it was saved with. */
function answerWithMoved(lineIds: string[]): void {
  mocks.moveFromSavedForLater.mockImplementation(() => {
    const moved = savedForLaterList.value.items.filter(({ id }) => lineIds.includes(id));
    cart.value = cartWith(Object.fromEntries(moved.map(({ productId, quantity }) => [productId, quantity])));

    return Promise.resolve(lineIds);
  });
}

describe("SavedForLaterDetails", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cart.value = cartWith({});
  });

  it("reports a product moved to the cart, as many as were saved, and takes it off the page", async () => {
    answerWithMoved(["line-1"]);
    const { addFirst, shownIds } = await mountPage();

    await addFirst();

    expect(mocks.moveFromSavedForLater).toHaveBeenCalledExactlyOnceWith("cart-1", ["line-1"]);
    expect(mocks.trackAddItemToCart).toHaveBeenCalledExactlyOnceWith({ id: "product-1" }, 1);
    expect(mocks.pushHistoricalEvent).toHaveBeenCalledWith({ eventType: "addToCart", productId: "product-1" });
    expect(shownIds()).toEqual(["line-2"]);
  });

  it("does not report a product that was not moved, and keeps it on the page", async () => {
    answerWithMoved([]);
    const { addFirst, shownIds } = await mountPage();

    await addFirst();

    expect(mocks.moveFromSavedForLater).toHaveBeenCalledOnce();
    expect(mocks.trackAddItemToCart).not.toHaveBeenCalled();
    expect(mocks.pushHistoricalEvent).not.toHaveBeenCalled();
    expect(shownIds()).toEqual(["line-1", "line-2"]);
  });

  it("reports of the list what was moved, and keeps the rest on the page", async () => {
    answerWithMoved(["line-2"]);
    const { addAll, shownIds } = await mountPage();

    await addAll();

    expect(mocks.trackAddItemsToCart).toHaveBeenCalledExactlyOnceWith([{ id: "product-2" }]);
    expect(mocks.pushHistoricalEvent).toHaveBeenCalledWith({ eventType: "addToCart", productIds: ["product-2"] });
    expect(shownIds()).toEqual(["line-1"]);
  });

  it("reports the whole list once it is moved", async () => {
    answerWithMoved(["line-1", "line-2"]);
    const { addAll } = await mountPage();

    await addAll();

    expect(mocks.trackAddItemsToCart).toHaveBeenCalledExactlyOnceWith([{ id: "product-1" }, { id: "product-2" }]);
    expect(mocks.pushHistoricalEvent).toHaveBeenCalledWith({
      eventType: "addToCart",
      productIds: ["product-1", "product-2"],
    });
  });

  it("neither reports nor shows as added a product of which the cart has as many as before", async () => {
    cart.value = cartWith({ "product-1": 5 });
    mocks.moveFromSavedForLater.mockImplementation(() => {
      cart.value = cartWith({ "product-1": 5, "product-2": 1 });

      return Promise.resolve(["line-2"]);
    });
    const { addAll } = await mountPage();

    await addAll();

    expect(mocks.trackAddItemsToCart).toHaveBeenCalledExactlyOnceWith([{ id: "product-2" }]);
    expect(mocks.openModal.mock.lastCall?.[0].props.items).toEqual([
      expect.objectContaining({ productId: "product-1", isAddedToCart: false }),
      expect.objectContaining({ productId: "product-2", isAddedToCart: true }),
    ]);
  });

  it("does not report the list when it was not moved", async () => {
    answerWithMoved([]);
    const { addAll } = await mountPage();

    await addAll();

    expect(mocks.moveFromSavedForLater).toHaveBeenCalledOnce();
    expect(mocks.trackAddItemsToCart).not.toHaveBeenCalled();
    expect(mocks.pushHistoricalEvent).not.toHaveBeenCalled();
  });
});
