import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import PurchasedProducts from "./purchased-products.vue";

const mocks = await vi.hoisted(async () => {
  const { ref: createRef } = await import("vue");

  return {
    prices: { result: createRef<unknown>(), error: createRef<unknown>(null) },
  };
});

vi.mock("vue-i18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    n: (value: number, format?: { currency: string }) =>
      format ? `${format.currency} ${value.toFixed(2)}` : String(value),
  }),
}));

vi.mock("@/core/globals", () => ({ globals: { currencyCode: "USD" } }));

vi.mock("@/core/api/graphql/cart", () => ({ useGetProductsPricesSumQuery: () => mocks.prices }));

vi.mock("@/core/api/graphql/catalog", () => ({
  useGetProductsAvailabilityQuery: () => ({
    result: ref({ products: { items: ["p1", "p2"].map(createAvailableProduct) } }),
    loading: ref(false),
    error: ref(null),
  }),
}));

vi.mock("@/shared/cart", () => ({ useShortCart: () => ({ cart: ref({ items: [] }) }) }));

vi.mock("../composables/useOrderScope", () => ({ useOrderScope: () => ({ orderScope: ref("private") }) }));

vi.mock("../composables/usePurchasedProductsByScope", () => ({
  usePurchasedProductsByScope: () => ({
    connection: ref({
      totalCount: 2,
      quickFilters: [],
      items: ["p1", "p2"].map((productId) => ({ productId, name: productId, sku: productId, lastQuantity: 1 })),
    }),
    loading: ref(false),
    error: ref(null),
  }),
}));

vi.mock("../composables/useReorderToCart", () => ({
  useReorderToCart: () => ({ addReorderLines: vi.fn(), changing: ref(false) }),
}));

vi.mock("../composables/useUser", () => ({ useUser: () => ({ organization: ref(null) }) }));

vi.mock("./purchased-products/purchased-product-row.vue", () => ({ default: { template: "<div />" } }));

function money(amount: number) {
  return { amount, formattedAmount: `$${amount.toFixed(2)}` };
}

function createAvailableProduct(id: string) {
  return {
    id,
    productType: "Physical",
    availabilityData: { isActive: true, isAvailable: true, isBuyable: true, isInStock: true, availableQuantity: 100 },
    price: { actual: money(10) },
  };
}

function setPrices(extendedPrices: Record<string, number>, totalWithTax: number): void {
  mocks.prices.result.value = {
    productsPricesSum: {
      total: money(totalWithTax),
      items: Object.entries(extendedPrices).map(([productId, amount]) => ({
        productId,
        quantity: 1,
        extendedPrice: money(amount),
      })),
    },
  };
}

async function mountWithSelection(ids: string[]) {
  const wrapper = mount(PurchasedProducts, {
    global: {
      stubs: {
        VcInput: true,
        VcAlert: true,
        VcCheckbox: true,
        VcEmptyView: true,
        VcWidget: { template: '<div><slot name="default-container" /></div>' },
        VcTable: { name: "VcTable", emits: ["update:selection"], template: "<div />" },
        OrdersFilterChips: true,
        OrdersSort: true,
        PurchasedProductsSelection: { name: "PurchasedProductsSelection", props: ["total"], template: "<div />" },
      },
      mocks: { $t: (key: string) => key },
    },
  });

  wrapper.findComponent({ name: "VcTable" }).vm.$emit("update:selection", ids);
  await nextTick();

  return wrapper.findComponent({ name: "PurchasedProductsSelection" });
}

describe("PurchasedProducts", () => {
  beforeEach(() => {
    mocks.prices.result.value = undefined;
    mocks.prices.error.value = null;
  });

  it("totals the selection without tax, as the rows show the prices", async () => {
    setPrices({ p1: 189, p2: 11.5 }, 240.6);

    const selection = await mountWithSelection(["p1", "p2"]);

    expect(selection.props("total")).toEqual({ amount: 200.5, formattedAmount: "USD 200.50" });
  });

  it("shows no total until every selected product is priced", async () => {
    setPrices({ p1: 189 }, 226.8);

    const selection = await mountWithSelection(["p1", "p2"]);

    expect(selection.exists()).toBe(true);
    expect(selection.props("total")).toBeUndefined();
  });

  it("shows no total when the prices fail to load", async () => {
    setPrices({ p1: 189 }, 226.8);
    mocks.prices.error.value = new Error("prices");

    const selection = await mountWithSelection(["p1"]);

    expect(selection.props("total")).toBeUndefined();
  });
});
