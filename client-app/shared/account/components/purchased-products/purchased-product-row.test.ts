import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, ref } from "vue";
import { Price } from "@/shared/catalog";
import PurchasedProductRow from "./purchased-product-row.vue";
import type { PurchasedProductFragment } from "@/core/api/graphql/types";
import type { ReorderLineType } from "@/core/utilities";

function translate(key: string, params?: unknown): string {
  return `${key}${JSON.stringify(params ?? {})}`;
}

const mocks = vi.hoisted(() => ({
  cartItems: [] as Array<{ id: string; productId: string; quantity: number }>,
  changeItemQuantityBatched: vi.fn(),
}));

vi.mock("@/shared/cart", () => ({
  DEFAULT_DEBOUNCE_IN_MS: 0,
  useShortCart: () => ({
    cart: ref({ items: mocks.cartItems }),
    changeItemQuantityBatched: mocks.changeItemQuantityBatched,
  }),
}));

const QuantityControlStub = defineComponent({
  name: "QuantityControl",
  props: { modelValue: { type: Number, default: 0 } },
  emits: ["update:cartItemQuantity"],
  template: "<div />",
});

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: translate, n: (value: number) => String(value) }),
}));

const ButtonStub = defineComponent({
  name: "VcButton",
  props: { disabled: { type: Boolean, default: false } },
  emits: ["click"],
  template: `<button type="button" :disabled="disabled" @click="$emit('click')"><slot /></button>`,
});

const REORDER = '[data-test-id="purchased-product-SB-1-reorder-button"]';
const HISTORY = '[data-test-id="purchased-product-SB-1-history-button"]';
const HISTORY_CELL = '[data-test-id="purchased-product-SB-1-history-cell"]';

function money(amount: number) {
  return {
    amount,
    formattedAmount: `$${amount.toFixed(2)}`,
    formattedAmountWithoutCurrency: amount.toFixed(2),
    currency: { code: "USD", symbol: "$" },
  };
}

function createProduct(overrides: Partial<PurchasedProductFragment> = {}): PurchasedProductFragment {
  return {
    productId: "p1",
    name: "Steel bolt",
    sku: "SB-1",
    brandName: "Bolts Inc",
    imageUrl: "",
    ordersCount: 3,
    quantity: 12,
    lastOrderedDate: "2026-12-01T00:00:00Z",
    lastQuantity: 4,
    showLastPlacedPrice: true,
    lastPlacedPrice: money(10),
    lastListPrice: money(10),
    currentListPrice: money(10),
    availableQuantity: 100,
    isReorderDue: false,
    isPriceChanged: false,
    isLowStock: false,
    ...overrides,
  } as unknown as PurchasedProductFragment;
}

function createLine(overrides: Partial<ReorderLineType> = {}): ReorderLineType {
  return {
    id: "p1",
    productId: "p1",
    name: "Steel bolt",
    sku: "SB-1",
    orderedQuantity: 4,
    quantity: 4,
    minQuantity: 1,
    packSize: 1,
    product: {
      id: "p1",
      slug: "steel-bolt",
      productType: "Physical",
      availabilityData: { isBuyable: true, isInStock: true, isAvailable: true, availableQuantity: 100 },
      price: { actual: money(10) },
    },
    ...overrides,
  } as unknown as ReorderLineType;
}

function mountRow(props: Partial<InstanceType<typeof PurchasedProductRow>["$props"]> = {}) {
  return mount(PurchasedProductRow, {
    props: { product: createProduct(), orderScope: "private", line: createLine(), ...props },
    global: {
      stubs: {
        VcButton: ButtonStub,
        VcCheckbox: true,
        VcLink: { template: "<a><slot /></a>" },
        RouterLink: { template: "<a><slot /></a>" },
        VcImage: true,
        VcBadge: { template: "<span><slot /></span>" },
        VcIcon: true,
        VcPriceDisplay: true,
        InStock: {
          name: "InStock",
          props: { isAvailable: Boolean, isInStock: Boolean, showLowStock: Boolean },
          template: "<span />",
        },
        QuantityControl: QuantityControlStub,
        PurchasedProductHistory: { name: "PurchasedProductHistory", template: "<section />" },
      },
      mocks: { $t: translate, $d: (value: string) => value, $n: (value: number) => String(value) },
    },
  });
}

describe("PurchasedProductRow", () => {
  beforeEach(() => {
    mocks.cartItems.length = 0;
    vi.clearAllMocks();
  });

  it("shows the orders and units, and a plain Reorder label", () => {
    const wrapper = mountRow();

    expect(wrapper.text()).toContain(
      translate("pages.account.orders.quick_list.items_and_units", {
        items: translate("pages.account.orders.by_item.orders_count", { n: "3" }),
        units: translate("pages.account.orders.quick_list.units", { n: "12" }),
      }),
    );
    expect(wrapper.find(REORDER).text()).toBe(translate("pages.account.orders.reorder.button"));
  });

  it("says the price is the same when it did not change", () => {
    expect(mountRow().text()).toContain("pages.account.orders.by_item.same_price");
  });

  it("shows which way the catalog price went and what it was", () => {
    const text = mountRow({
      product: createProduct({ isPriceChanged: true, currentListPrice: money(8) }),
    }).text();

    expect(text).toContain("pages.account.orders.reorder.price_down");
    expect(text).toContain('pages.account.orders.reorder.was_price{"price":"$10.00"}');
  });

  it.each([
    { lastQuantity: 4, expected: 9 },
    { lastQuantity: 12, expected: 7 },
  ])("shows the discounted price of $lastQuantity units beside the catalog price", ({ lastQuantity, expected }) => {
    const wrapper = mountRow({
      product: createProduct({
        lastQuantity,
        currentPrice: {
          actual: money(9),
          tierPrices: [
            { quantity: 10, price: money(7) },
            { quantity: 1, price: money(9) },
          ],
        },
      }),
    });

    expect(wrapper.findComponent(Price).props("value")).toEqual({ list: money(10), actual: money(expected) });
    expect(wrapper.text()).toContain("pages.account.orders.by_item.same_price");
  });

  it("does not compare when the catalog price cannot be compared now", () => {
    const text = mountRow({ product: createProduct({ currentListPrice: undefined }) }).text();

    expect(text).not.toContain("same_price");
    expect(text).not.toContain("was_price");
  });

  it("compares the catalog prices also when the price paid may not be shown", () => {
    const text = mountRow({
      product: createProduct({ isPriceChanged: true, showLastPlacedPrice: false, currentListPrice: money(12) }),
    }).text();

    expect(text).toContain("pages.account.orders.reorder.price_up");
    expect(text).toContain('pages.account.orders.reorder.was_price{"price":"$10.00"}');
  });

  it("emits reorder, and blocks it for a product that can no longer be bought", async () => {
    const wrapper = mountRow();

    await wrapper.find(REORDER).trigger("click");

    expect(wrapper.emitted("reorder")).toHaveLength(1);
    expect(
      mountRow({ line: createLine({ unavailableReason: "unavailable" }) })
        .find(REORDER)
        .attributes(),
    ).toHaveProperty("disabled");
  });

  it.each([
    { unavailableReason: "unavailable" as const, title: "common.messages.product_no_longer_available" },
    { unavailableReason: "outOfStock" as const, title: "common.messages.product_out_of_stock" },
  ])("blocks reorder and says why when the reason is $unavailableReason", ({ unavailableReason, title }) => {
    const attributes = mountRow({ line: createLine({ unavailableReason }) })
      .find(REORDER)
      .attributes();

    expect(attributes).toHaveProperty("disabled");
    expect(attributes.title).toBe(translate(title));
  });

  it.each([
    { unavailableReason: "outOfStock" as const, isBuyable: true },
    { unavailableReason: "configurable" as const, isBuyable: true },
    { unavailableReason: "unavailable" as const, isBuyable: false },
  ])(
    "tells the stock chip whether a product with no stock is still sold: $unavailableReason",
    ({ unavailableReason, isBuyable }) => {
      const line = createLine({ unavailableReason });
      line.product!.availabilityData = {
        ...line.product!.availabilityData,
        isBuyable,
        isInStock: false,
        isAvailable: false,
      };

      expect(mountRow({ line }).findComponent({ name: "InStock" }).props("isAvailable")).toBe(isBuyable);
    },
  );

  it("does not call a product that is no longer sold in stock, whatever is left of it", () => {
    const line = createLine({ unavailableReason: "unavailable" });
    line.product!.availabilityData = { ...line.product!.availabilityData, isInStock: true, isBuyable: false };

    expect(mountRow({ line }).findComponent({ name: "InStock" }).props("isInStock")).toBe(false);
    expect(mountRow().findComponent({ name: "InStock" }).props("isInStock")).toBe(true);
  });

  it("marks low stock on the stock chip", () => {
    expect(mountRow().findComponent({ name: "InStock" }).props("showLowStock")).toBe(true);
  });

  it("lets the row be selected only when the table allows it", () => {
    const checkbox = (props: Parameters<typeof mountRow>[0]) =>
      mountRow(props).findComponent({ name: "VcCheckbox" }).attributes("disabled");

    expect(checkbox({ selectable: true })).toBe("false");
    expect(checkbox({ selectable: false })).toBe("true");
    expect(checkbox({ selectable: true, disabled: true })).toBe("true");
  });

  it("sends a configurable product to its page instead of reordering", () => {
    const wrapper = mountRow({ line: createLine({ unavailableReason: "configurable" }) });

    expect(wrapper.find(REORDER).exists()).toBe(false);
    expect(wrapper.text()).toContain("pages.account.orders.by_item.choose_options");
  });

  it("opens the order history on the toggle", async () => {
    const wrapper = mountRow();

    expect(wrapper.findComponent({ name: "PurchasedProductHistory" }).exists()).toBe(false);

    await wrapper.find(HISTORY).trigger("click");

    expect(wrapper.findComponent({ name: "PurchasedProductHistory" }).exists()).toBe(true);
    expect(wrapper.find(HISTORY_CELL).exists()).toBe(true);
  });

  it("opens the order history inside the card in the mobile view", async () => {
    const wrapper = mountRow({ card: true });

    await wrapper.find(HISTORY).trigger("click");

    expect(wrapper.findComponent({ name: "PurchasedProductHistory" }).exists()).toBe(true);
    expect(wrapper.find(HISTORY_CELL).exists()).toBe(false);
  });

  it("swaps Reorder for a stepper with the cart quantity once the product is in the cart", async () => {
    mocks.cartItems.push({ id: "li-1", productId: "p1", quantity: 6 });
    const wrapper = mountRow();
    const stepper = wrapper.findComponent(QuantityControlStub);

    expect(wrapper.find(REORDER).exists()).toBe(false);
    expect(stepper.props("modelValue")).toBe(6);

    stepper.vm.$emit("update:cartItemQuantity", 0);
    await wrapper.vm.$nextTick();

    expect(mocks.changeItemQuantityBatched).toHaveBeenCalledWith("li-1", 0);
  });
});
