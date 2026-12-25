import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";
import SkuMissionModal from "./sku-mission-modal.vue";
import type { MissionDataType } from "../composables";

const mocks = vi.hoisted(() => ({
  analytics: vi.fn(),
  trackAddItemToCart: vi.fn(),
  updateItemCartQuantity: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

const cart = ref();

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));

vi.mock("@/core/composables", () => ({
  useAnalytics: () => ({ analytics: mocks.analytics }),
  useBrowserTarget: () => ({ browserTarget: ref("_self") }),
}));

vi.mock("@/core/composables/useAnalyticsUtils", () => ({
  useAnalyticsUtils: () => ({ trackAddItemToCart: mocks.trackAddItemToCart }),
}));

vi.mock("@/core/utilities", () => ({ getProductRoute: () => "/product", Logger: { error: vi.fn() } }));

vi.mock("@/shared/cart/composables", () => ({
  useShortCart: () => ({ cart, updateItemCartQuantity: mocks.updateItemCartQuantity, changing: ref(false) }),
}));

vi.mock("@/shared/catalog/components", () => ({ CountInCart: {}, InStock: {} }));

vi.mock("@/shared/common/components/quantity-control.vue", () => ({
  default: { name: "QuantityControl", props: ["name"], template: "<div />" },
}));

vi.mock("@/shared/modal/composables/useCloseModalOnRouteChange", () => ({ useCloseModalOnRouteChange: vi.fn() }));

vi.mock("@/shared/notification", () => ({ useNotifications: () => ({ success: mocks.success, error: mocks.error }) }));

vi.mock("../composables", () => ({
  MISSION_STATUS: { Completed: "Completed" },
  MISSION_TYPE: { PerSkuAny: "PerSkuAny" },
  useMissionCard: () => ({ view: computed(() => ({ title: "Mission" })), formatCurrency: String }),
}));

vi.mock("./mission-date-badge.vue", () => ({ default: { template: "<div />" } }));

const bolt = { id: "product-1", code: "SKU-1", name: "Bolt" };
const nut = { id: "product-2", code: "SKU-2", name: "Nut" };

/** Sets the given quantities, by product id, and adds them to the cart. */
async function addQuantities(quantities: Record<string, number>): Promise<void> {
  const mission = {
    items: [bolt, nut].map((product) => ({ productId: product.id, targetQuantity: 5, product })),
  } as unknown as MissionDataType;
  const wrapper = mount(SkuMissionModal, {
    props: { mission },
    global: {
      stubs: {
        VcModal: { template: "<div><slot /><slot name='actions' :close='() => {}' /></div>" },
        VcLineItems: {
          props: ["items"],
          template: "<div><slot v-for='item in items' :key='item.id' :item='item' /></div>",
        },
        VcButton: { template: "<button><slot /></button>" },
        VcChip: true,
        VcIcon: true,
      },
      mocks: { $t: (key: string) => key, $n: String },
    },
  });

  wrapper.findAllComponents({ name: "QuantityControl" }).forEach((control) => {
    const quantity = quantities[control.props("name") as string];

    if (quantity !== undefined) {
      control.vm.$emit("update:modelValue", quantity);
    }
  });
  await flushPromises();
  await wrapper.findAll("button").at(-1)!.trigger("click");
  await flushPromises();
}

describe("SkuMissionModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cart.value = { items: [{ productId: "product-2", quantity: 2 }] };
    // The cart holds the products by the time the request is answered.
    mocks.updateItemCartQuantity.mockImplementation((productId: string, quantity: number) => {
      cart.value = {
        items: [
          ...cart.value.items.filter((item: { productId: string }) => item.productId !== productId),
          { productId, quantity },
        ],
      };
      return Promise.resolve({ data: { updateCartQuantity: cart.value } });
    });
  });

  it("reports a product new to the cart as added, and a line already in it as updated", async () => {
    await addQuantities({ "product-1": 3, "product-2": 4 });

    expect(mocks.trackAddItemToCart).toHaveBeenCalledExactlyOnceWith(bolt, 3, { source_block: "sku-mission" });
    expect(mocks.analytics).toHaveBeenCalledExactlyOnceWith("updateCartItem", "SKU-2", 4, 2);
    expect(mocks.success).toHaveBeenCalledOnce();
    expect(mocks.error).not.toHaveBeenCalled();
  });

  it.each([
    ["the cart kept as it was", { data: { updateCartQuantity: { items: [{ productId: "product-2", quantity: 2 }] } } }],
    ["was not answered", {}],
    ["failed", new Error("offline")],
  ])("reports the product the cart took when another %s, and tells of that", async (_case, answer) => {
    mocks.updateItemCartQuantity.mockImplementation((productId: string, quantity: number) => {
      if (productId === "product-1") {
        return Promise.resolve({ data: { updateCartQuantity: { items: [{ productId, quantity }] } } });
      }

      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
    });

    await addQuantities({ "product-1": 3, "product-2": 4 });

    expect(mocks.updateItemCartQuantity).toHaveBeenCalledTimes(2);
    expect(mocks.trackAddItemToCart).toHaveBeenCalledExactlyOnceWith(bolt, 3, { source_block: "sku-mission" });
    expect(mocks.analytics).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledOnce();
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it("reports nothing of a product the cart did not take, nor of a line that stayed as it was", async () => {
    mocks.updateItemCartQuantity.mockResolvedValue({ data: { updateCartQuantity: cart.value } });

    await addQuantities({ "product-1": 3, "product-2": 4 });

    expect(mocks.updateItemCartQuantity).toHaveBeenCalledTimes(2);
    expect(mocks.trackAddItemToCart).not.toHaveBeenCalled();
    expect(mocks.analytics).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledOnce();
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it("reports nothing when the request fails", async () => {
    mocks.updateItemCartQuantity.mockRejectedValue(new Error("offline"));

    await addQuantities({ "product-1": 3 });

    expect(mocks.updateItemCartQuantity).toHaveBeenCalledOnce();
    expect(mocks.trackAddItemToCart).not.toHaveBeenCalled();
    expect(mocks.analytics).not.toHaveBeenCalled();
  });
});
