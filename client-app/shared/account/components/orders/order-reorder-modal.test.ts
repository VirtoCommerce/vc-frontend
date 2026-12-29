import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, nextTick, ref } from "vue";
import OrderReorderModal from "./order-reorder-modal.vue";
import type { CustomerOrderType } from "@/core/api/graphql/types";

const mocks = await vi.hoisted(async () => {
  const { ref: createRef } = await import("vue");

  return {
    availability: { result: createRef<unknown>(), loading: createRef(false), error: createRef<unknown>(null) },
    prices: { result: createRef<unknown>(), error: createRef<unknown>(null) },
  };
});

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: translate, n: (value: number) => String(value) }),
}));

vi.mock("@/core/api/graphql/catalog", () => ({
  useGetProductsAvailabilityQuery: () => mocks.availability,
}));

vi.mock("@/core/api/graphql/cart", () => ({
  useGetProductsPricesSumQuery: () => mocks.prices,
}));

vi.mock("@/shared/cart", () => ({
  useShortCart: () => ({ addItemsToCart: vi.fn(), changing: ref(false) }),
}));

vi.mock("@/shared/catalog", () => ({
  InStock: { name: "InStock", template: "<span />" },
}));

vi.mock("@/shared/notification", () => ({
  useNotifications: () => ({ success: vi.fn(), warning: vi.fn() }),
}));

enableAutoUnmount(afterEach);

function translate(key: string, params?: unknown): string {
  return `${key}${JSON.stringify(params ?? {})}`;
}

// Mirrors VcQuantityStepper's contract: its `ariaLabel` prop names the input.
const QuantityStepperStub = defineComponent({
  name: "VcQuantityStepper",
  props: { ariaLabel: { type: String, default: undefined } },
  template: "<input :aria-label=\"ariaLabel ?? 'ui_kit.labels.product_quantity'\" />",
});

const SlotStub = { template: "<div><slot /></div>" };

function money(amount: number) {
  return {
    amount,
    formattedAmount: `$${amount.toFixed(2)}`,
    formattedAmountWithoutCurrency: amount.toFixed(2),
    currency: { code: "USD", symbol: "$" },
  };
}

function createOrder(): CustomerOrderType {
  return {
    id: "o1",
    number: "CO-1",
    createdDate: "2026-12-01T00:00:00Z",
    items: [
      {
        id: "l1",
        productId: "p1",
        name: "Steel bolt",
        sku: "SB-1",
        quantity: 2,
        showPlacedPrice: true,
        placedPrice: money(10),
        price: money(10),
        isGift: false,
      },
    ],
  } as unknown as CustomerOrderType;
}

function setAvailableProduct(): void {
  mocks.availability.result.value = {
    products: {
      items: [
        {
          id: "p1",
          slug: "steel-bolt",
          productType: "Physical",
          minQuantity: 1,
          packSize: 1,
          isConfigurable: false,
          availabilityData: {
            isActive: true,
            isAvailable: true,
            isBuyable: true,
            isInStock: true,
            availableQuantity: 50,
          },
          price: { actual: money(10) },
        },
      ],
    },
  };
}

function mountModal(order = createOrder()) {
  return mount(OrderReorderModal, {
    props: { order },
    global: {
      stubs: {
        VcModal: { template: '<div><slot /><slot name="actions" :close="() => {}" /></div>' },
        VcAlert: { name: "VcAlert", props: ["color"], template: "<div><slot /></div>" },
        VcCheckbox: true,
        VcLineItems: {
          name: "VcLineItems",
          props: ["withSubtotal", "mobileView"],
          template:
            '<div><slot name="line-items" /><span v-if="withSubtotal" data-test-id="subtotal">subtotal</span></div>',
        },
        VcLineItem: {
          props: ["total"],
          template:
            '<div><slot /><div data-test-id="status"><slot name="status" /></div><span v-if="total" data-test-id="line-total">{{ total.formattedAmount }}</span><slot name="after" /></div>',
        },
        VcLoaderOverlay: true,
        VcButton: { props: ["disabled"], template: '<button :disabled="disabled"><slot /></button>' },
        VcTypography: SlotStub,
        VcBadge: SlotStub,
        VcIcon: true,
        VcAddToCart: true,
        VcQuantityStepper: QuantityStepperStub,
      },
      mocks: { $t: translate, $d: (value: string) => value, $n: (value: number) => String(value) },
    },
  });
}

describe("OrderReorderModal", () => {
  beforeEach(() => {
    mocks.availability.result.value = undefined;
    mocks.availability.error.value = null;
    mocks.prices.result.value = undefined;
    mocks.prices.error.value = null;
    setAvailableProduct();
  });

  it("names each quantity input after its product", async () => {
    const wrapper = mountModal();
    await nextTick();

    expect(wrapper.get("input").attributes("aria-label")).toBe(
      'pages.account.orders.reorder.quantity_label{"name":"Steel bolt"}',
    );
  });

  it("shows the stock in the row's status, once", async () => {
    const wrapper = mountModal();
    await nextTick();

    expect(wrapper.findAllComponents({ name: "InStock" })).toHaveLength(1);
    expect(wrapper.get('[data-test-id="status"]').findComponent({ name: "InStock" }).exists()).toBe(true);
  });

  it("shows the available and the unavailable lines as compact cards on a phone", async () => {
    const order = createOrder();
    order.items.push({ ...order.items[0], id: "l2", productId: "p2", name: "Gone" });

    const wrapper = mountModal(order);
    await nextTick();

    expect(wrapper.findAllComponents({ name: "VcLineItems" }).map((list) => list.props("mobileView"))).toEqual([
      "compact",
      "compact",
    ]);
  });

  it("keeps the lines and the Add button when only the prices fail to load", async () => {
    mocks.prices.error.value = new Error("prices");
    const wrapper = mountModal();
    await nextTick();

    const alerts = wrapper.findAllComponents({ name: "VcAlert" }).map((alert) => alert.text());

    expect(alerts.some((text) => text.startsWith("pages.account.orders.reorder.prices_error"))).toBe(true);
    expect(alerts.some((text) => text.startsWith("pages.account.orders.reorder.load_error"))).toBe(false);
    expect(wrapper.find("input").exists()).toBe(true);
    expect(wrapper.get('[data-test-id="order-reorder-add-button"]').attributes("disabled")).toBeUndefined();
  });

  function setPrices(quantity: number): void {
    mocks.prices.result.value = {
      productsPricesSum: {
        items: [
          {
            productId: "p1",
            quantity,
            showPlacedPrice: true,
            placedPrice: money(10),
            listPrice: money(10),
            extendedPrice: money(10 * quantity),
            listTotal: money(10 * quantity),
          },
        ],
      },
    };
  }

  it("hides line totals and the subtotal until the prices match the quantities", async () => {
    setPrices(3);
    const wrapper = mountModal();
    await nextTick();

    expect(wrapper.find('[data-test-id="line-total"]').exists()).toBe(false);
    expect(wrapper.find('[data-test-id="subtotal"]').exists()).toBe(false);

    setPrices(2);
    await nextTick();

    expect(wrapper.find('[data-test-id="line-total"]').text()).toBe("$20.00");
    expect(wrapper.find('[data-test-id="subtotal"]').exists()).toBe(true);
  });

  it("keeps the subtotal for a product the price answer leaves out, with no line total", async () => {
    mocks.prices.result.value = { productsPricesSum: { items: [] } };
    const wrapper = mountModal();
    await nextTick();

    expect(wrapper.find('[data-test-id="line-total"]').exists()).toBe(false);
    expect(wrapper.find('[data-test-id="subtotal"]').exists()).toBe(true);
  });

  it("hides line totals and the subtotal when a price request fails after a result", async () => {
    setPrices(2);
    const wrapper = mountModal();
    await nextTick();

    expect(wrapper.find('[data-test-id="line-total"]').exists()).toBe(true);
    expect(wrapper.find('[data-test-id="subtotal"]').exists()).toBe(true);

    mocks.prices.error.value = new Error("prices");
    await nextTick();

    expect(wrapper.find('[data-test-id="line-total"]').exists()).toBe(false);
    expect(wrapper.find('[data-test-id="subtotal"]').exists()).toBe(false);
  });

  it("replaces the lines with an error when the products fail to load", async () => {
    mocks.availability.result.value = undefined;
    mocks.availability.error.value = new Error("availability");
    const wrapper = mountModal();
    await nextTick();

    expect(wrapper.text()).toContain("pages.account.orders.reorder.load_error");
    expect(wrapper.find("input").exists()).toBe(false);
    expect(wrapper.get('[data-test-id="order-reorder-add-button"]').attributes("disabled")).toBeDefined();
  });
});
