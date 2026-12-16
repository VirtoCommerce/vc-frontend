import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import PurchasedProductRow from "./purchased-product-row.vue";
import type { PurchasedProductFragment } from "@/core/api/graphql/types";
import type { ReorderLineType } from "@/core/utilities";

function translate(key: string, params?: unknown): string {
  return `${key}${JSON.stringify(params ?? {})}`;
}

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

function money(amount: number) {
  return { amount, formattedAmount: `$${amount.toFixed(2)}`, currency: { code: "USD" } };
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
    currentPrice: { actual: money(10) },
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
      availabilityData: { isInStock: true, isAvailable: true, availableQuantity: 100 },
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
        InStock: true,
        PurchasedProductHistory: { name: "PurchasedProductHistory", template: "<section />" },
      },
      mocks: { $t: translate, $d: (value: string) => value, $n: (value: number) => String(value) },
    },
  });
}

describe("PurchasedProductRow", () => {
  it("shows the orders and units, and the last quantity on Reorder", () => {
    const wrapper = mountRow();

    expect(wrapper.text()).toContain(
      translate("pages.account.orders.quick_list.items_and_units", {
        items: translate("pages.account.orders.by_item.orders_count", { n: "3" }),
        units: translate("pages.account.orders.quick_list.units", { n: "12" }),
      }),
    );
    expect(wrapper.find(REORDER).text()).toBe('pages.account.orders.by_item.reorder_quantity{"quantity":"4"}');
  });

  it("says the price is the same when it did not change", () => {
    expect(mountRow().text()).toContain("pages.account.orders.by_item.same_price");
  });

  it("shows which way the price went and the last price paid", () => {
    const text = mountRow({
      product: createProduct({ isPriceChanged: true, currentPrice: { actual: money(12) } } as never),
    }).text();

    expect(text).toContain("pages.account.orders.reorder.price_up");
    expect(text).toContain('pages.account.orders.reorder.was_price{"price":"$10.00"}');
  });

  it("hides the comparison when the last price may not be shown", () => {
    const text = mountRow({
      product: createProduct({ isPriceChanged: true, showLastPlacedPrice: false }),
    }).text();

    expect(text).not.toContain("was_price");
    expect(text).not.toContain("same_price");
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
  });
});
