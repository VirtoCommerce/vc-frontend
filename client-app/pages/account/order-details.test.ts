import { flushPromises, shallowMount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import OrderDetails from "./order-details.vue";
import type { ShortCartFragment } from "@/core/api/graphql/types";

const mocks = vi.hoisted(() => ({ addItemsToCart: vi.fn(), trackAddItemsToCart: vi.fn(), openModal: vi.fn() }));

const cart = ref<Pick<ShortCartFragment, "items" | "validationErrors">>({ items: [], validationErrors: [] });

function orderLine(productId: string, options: { isGift?: boolean; product?: object | null } = {}) {
  const { isGift = false, product = { id: productId, code: `today-${productId}`, name: "Name of today" } } = options;

  return {
    id: `line-${productId}`,
    productId,
    sku: `SKU-${productId}`,
    name: `Item ${productId}`,
    quantity: 2,
    isGift,
    product,
  };
}

const order = {
  number: "CO-1",
  status: "Completed",
  items: [orderLine("a"), orderLine("b"), orderLine("deleted", { product: null }), orderLine("gift", { isGift: true })],
};

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));

vi.mock("@vueuse/core", () => ({
  breakpointsTailwind: {},
  useBreakpoints: () => ({ smaller: () => ref(false) }),
}));

vi.mock("@/core/composables", () => ({ useBreadcrumbs: () => ref([]), usePageHead: vi.fn() }));

vi.mock("@/core/composables/useAnalyticsUtils", () => ({
  useAnalyticsUtils: () => ({ trackAddItemsToCart: mocks.trackAddItemsToCart }),
}));

vi.mock("@/shared/account", () => ({
  OrderLineItems: { template: "<div />" },
  OrderStatus: { template: "<div />" },
  useUserOrder: () => ({
    order: ref(order),
    giftItems: ref([]),
    mainCurrencyOrderItems: ref([]),
    otherCurrencyOrderItemGroups: ref([]),
    orderItemsGroupedByVendor: ref({}),
    deliveryAddress: ref(undefined),
    pickupLocation: ref(undefined),
    billingAddress: ref(undefined),
    shipment: ref(undefined),
    payment: ref(undefined),
    allItemsAreDigital: ref(false),
    fetchFullOrder: vi.fn(),
    clearOrder: vi.fn(),
  }),
}));

vi.mock("@/shared/cart", async () => {
  const { getItemsForAddBulkItemsToCartResultsModal, isAddedToCart } =
    await vi.importActual<typeof import("@/shared/cart/utils")>("@/shared/cart/utils");

  return {
    getItemsForAddBulkItemsToCartResultsModal,
    isAddedToCart,
    useShortCart: () => ({ cart, addItemsToCart: mocks.addItemsToCart }),
  };
});

vi.mock("@/shared/cart/components/add-bulk-items-to-cart-results-modal.vue", () => ({ default: {} }));

vi.mock("@/shared/checkout", () => ({ AcceptedGifts: {}, OrderCommentSection: {}, OrderSummary: {} }));

vi.mock("@/shared/checkout/composables/useBopis.ts", () => ({ BOPIS_CODE: "BuyOnlinePickupInStore" }));

vi.mock("@/shared/common", () => ({ AddressInfo: {}, VendorName: {} }));

vi.mock("@/shared/common/components/address-info-modal.vue", () => ({ default: {} }));

vi.mock("@/shared/layout", () => ({ BackButtonInHeader: {} }));

vi.mock("@/shared/modal", () => ({ useModal: () => ({ openModal: mocks.openModal, closeModal: vi.fn() }) }));

/** The cart as the platform answers it, or nothing for a request that failed. */
async function reorder(updatedCart: typeof cart.value | undefined): Promise<void> {
  mocks.addItemsToCart.mockImplementation(() => {
    cart.value = updatedCart ?? cart.value;
    return Promise.resolve(updatedCart);
  });

  const wrapper = shallowMount(OrderDetails, {
    props: { orderId: "order-1" },
    global: {
      mocks: {
        $t: (key: string) => key,
        $cfg: { line_items_group_by_vendor_enabled: false },
        $canRenderExtensionPoint: () => false,
      },
      stubs: { VcButton: { name: "VcButton", template: "<button><slot /></button>" } },
    },
  });

  await wrapper
    .findAll("button")
    .find((button) => button.text() === "common.buttons.reorder_all")!
    .trigger("click");
  await flushPromises();
}

function cartWith(productIds: string[], validationErrors: object[] = []): typeof cart.value {
  return { items: productIds.map((productId) => ({ productId, quantity: 1 })), validationErrors } as typeof cart.value;
}

function shownResults(): Record<string, boolean> {
  const { items } = mocks.openModal.mock.calls[0][0].props as {
    items: { productId: string; isAddedToCart: boolean }[];
  };

  return Object.fromEntries(items.map(({ productId, isAddedToCart }) => [productId, isAddedToCart]));
}

describe("OrderDetails", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cart.value = cartWith([]);
  });

  it("reports a reorder with the products as the order names them, without gifts and deleted products", async () => {
    await reorder(cartWith(["a", "b", "deleted"]));

    expect(mocks.trackAddItemsToCart).toHaveBeenCalledExactlyOnceWith(
      [
        { id: "a", code: "SKU-a", name: "Item a" },
        { id: "b", code: "SKU-b", name: "Item b" },
      ],
      { source_block: "reorder" },
    );
  });

  it.each([
    ["names the product", { objectType: "CatalogProduct", objectId: "b" }],
    ["is for a configuration and does not name it", { objectType: "LineItem", objectId: undefined }],
  ])("neither reports nor shows as added a product the cart refused, when the error %s", async (_error, error) => {
    await reorder(cartWith(["a", "deleted"], [error]));

    expect(mocks.trackAddItemsToCart).toHaveBeenCalledExactlyOnceWith([expect.objectContaining({ id: "a" })], {
      source_block: "reorder",
    });
    expect(shownResults()).toEqual({ a: true, b: false, deleted: true });
  });

  it("neither reports nor shows as added a product the cart refused more of than it had", async () => {
    cart.value = cartWith(["b"]);

    await reorder(cartWith(["a", "b"], [{ objectType: "LineItem", objectId: undefined }]));

    expect(mocks.trackAddItemsToCart).toHaveBeenCalledExactlyOnceWith([expect.objectContaining({ id: "a" })], {
      source_block: "reorder",
    });
    expect(shownResults()).toEqual({ a: true, b: false, deleted: false });
  });

  it("neither reports nor shows as added anything when the request failed", async () => {
    cart.value = cartWith(["b"]);

    await reorder(undefined);

    expect(mocks.addItemsToCart).toHaveBeenCalledOnce();
    expect(mocks.trackAddItemsToCart).not.toHaveBeenCalled();
    expect(shownResults()).toEqual({ a: false, b: false, deleted: false });
  });
});
