import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, defineComponent } from "vue";
import { setGlobals } from "@/core/globals";
import { createWrapperFactory } from "@/core/utilities/tests";
import { InStock } from "@/shared/catalog";
import Subscriptions from "./subscriptions.vue";
import type { Product } from "@/core/api/graphql/types";
import type { PreparedLineItemType } from "@/core/types";
import type { I18n } from "@/i18n";
import ProductEyebrow from "@/shared/catalog/components/product-eyebrow.vue";
import WishlistProductsSkeleton from "@/shared/wishlists/components/wishlist-products-skeleton.vue";

const state = vi.hoisted(() => ({ fetching: false }));

const product = vi.hoisted(
  () =>
    ({
      id: "product-1",
      code: "SKU-1",
      name: "Product",
      brandName: "Acme",
      availabilityData: { isInStock: true, availableQuantity: 3 },
      properties: [
        { name: "Brand", value: "Acme" },
        { name: "Color", value: "Red" },
        { name: "Size", value: "M" },
        { name: "Weight", value: "1 kg" },
      ],
    }) as unknown as Product,
);

vi.mock("@/core/composables", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/composables")>()),
  usePageHead: () => {},
}));

vi.mock("@/core/composables/useModuleSettings", () => ({
  useModuleSettings: () => ({ getModuleSettings: () => ({ continue_shopping_link: undefined }) }),
}));

vi.mock("@/core/composables/useThemeContext", () => ({
  useThemeContext: () => ({ themeContext: computed(() => ({ settings: { vendor_enabled: false } })) }),
}));

vi.mock("@/core/utilities", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/utilities")>()),
  prepareLineItemForProduct: (item: Product) => ({
    id: item.id,
    name: item.name,
    product: item,
    availabilityData: item.availabilityData,
  }),
}));

vi.mock("@/shared/broadcast", () => ({ dataChangedEvent: "data-changed", useBroadcast: () => ({ emit: vi.fn() }) }));

vi.mock("@/shared/cart", async () => {
  const { ref: vueRef } = await import("vue");

  return {
    useShortCart: () => ({ loading: vueRef(false), cart: vueRef({ items: [] }) }),
    AddToCart: { template: "<div><slot /></div>" },
  };
});

vi.mock("@/shared/catalog", async () => {
  const { ref: vueRef } = await import("vue");

  return {
    InStock: { name: "InStock", props: { showLowStock: Boolean }, template: "<span />" },
    CountInCart: { template: "<span />" },
    useProducts: () => ({ fetchProducts: vi.fn(), products: vueRef([product]), fetchingProducts: vueRef(false) }),
  };
});

vi.mock("@/shared/modal", () => ({ useModal: () => ({ openModal: vi.fn() }) }));

vi.mock("../components", () => ({ DeactivateBackInStockSubscriptionModal: {}, BackInStockNotifyButton: {} }));

vi.mock("../composables", async () => {
  const { ref: vueRef } = await import("vue");

  return {
    useBackInStockSubscriptions: () => ({
      fetchSubscriptions: vi.fn(),
      fetching: vueRef(state.fetching),
      subscriptions: vueRef([{ productId: "product-1" }]),
      pagination: vueRef({ page: 1, pages: 1, itemsPerPage: 10, totalCount: 1 }),
      isProductSubscriptionActive: () => false,
    }),
  };
});

enableAutoUnmount(afterEach);

const VcLineItemsStub = defineComponent({
  name: "VcLineItems",
  props: { items: { type: Array<PreparedLineItemType>, required: true } },

  template: `<div>
    <div v-for="item in items" :key="item.id">
      <slot name="eyebrow" :item="item" />
      <slot :item="item" />
    </div>
  </div>`,
});

async function mountPage() {
  const wrapper = createWrapperFactory(mount, Subscriptions, {
    global: {
      components: { VcLineItems: VcLineItemsStub },
      stubs: {
        VcTypography: true,
        VcInput: true,
        VcButton: true,
        VcPagination: true,
        VcEmptyView: true,
        ProductEyebrow: true,
        WishlistProductsSkeleton: true,
      },
    },
  })();

  await flushPromises();

  return wrapper;
}

describe("Back-in-stock subscriptions page", () => {
  setGlobals({ i18n: { global: { t: (key: string) => key, d: String, n: String } } as unknown as I18n });

  beforeEach(() => {
    state.fetching = false;
  });

  it("loads with the skeleton of its rows", async () => {
    state.fetching = true;

    const wrapper = await mountPage();

    expect(wrapper.findComponent(WishlistProductsSkeleton).exists()).toBe(true);
  });

  it("shows the product's eyebrow over its name", async () => {
    const wrapper = await mountPage();

    expect(wrapper.getComponent(ProductEyebrow).props("product")).toEqual(product);
  });

  it("lists three properties besides the brand the eyebrow names", async () => {
    const wrapper = await mountPage();
    const { properties } = wrapper.getComponent(VcLineItemsStub).props("items")[0];

    expect(properties?.map(({ name }: { name: string }) => name)).toEqual(["Color", "Size", "Weight"]);
  });

  it("flags a low stock", async () => {
    const wrapper = await mountPage();

    expect(wrapper.getComponent(InStock).props("showLowStock")).toBe(true);
  });
});
