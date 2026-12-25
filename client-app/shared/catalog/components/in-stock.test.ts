import { enableAutoUnmount, shallowMount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { MAX_DISPLAY_IN_STOCK_QUANTITY } from "@/core/constants";
import { createI18n } from "@/i18n";
import { DEFAULT_LOW_STOCK_THRESHOLD } from "@/shared/catalog/constants/product";
import { uiKit } from "@/ui-kit";
import enMessages from "../../../../locales/en.json";
import InStock from "./in-stock.vue";

const themeContext = ref();

vi.mock("@/core/composables/useThemeContext", () => ({ useThemeContext: () => ({ themeContext }) }));

function setLowStockThreshold(value: unknown) {
  themeContext.value = {
    storeSettings: {
      modules: [
        {
          moduleId: "VirtoCommerce.XOrder",
          settings: [{ name: "XOrder.PurchasedProductsLowStockThreshold", value }],
        },
      ],
    },
  };
}

enableAutoUnmount(afterEach);

describe("in-stock chip", () => {
  beforeEach(() => {
    themeContext.value = { storeSettings: { modules: [] } };
  });

  function mountChip(props: InstanceType<typeof InStock>["$props"]) {
    const i18n = createI18n("en", "USD");
    i18n.global.setLocaleMessage("en", enMessages);

    return shallowMount(InStock, {
      props,
      global: { plugins: [i18n, uiKit], stubs: { VcChip: false }, renderStubDefaultSlot: true },
    }).getComponent({ name: "VcChip" });
  }

  it("reads a low count as In stock: N when asked not to show low stock", () => {
    const chip = mountChip({ isInStock: true, quantity: DEFAULT_LOW_STOCK_THRESHOLD });

    expect(chip.text()).toBe(`In stock: ${DEFAULT_LOW_STOCK_THRESHOLD}`);
    expect(chip.props("color")).toBe("success");
    expect(chip.attributes("title")).toBeUndefined();
  });

  it.each([
    { quantity: 20, text: "Low stock: 20", color: "warning" },
    { quantity: 21, text: "In stock: 21", color: "success" },
  ])("reads $quantity as $text when the store's threshold is 20", ({ quantity, text, color }) => {
    setLowStockThreshold(20);
    const chip = mountChip({ isInStock: true, quantity, showLowStock: true });

    expect(chip.text()).toBe(text);
    expect(chip.props("color")).toBe(color);
  });

  it("calls no stock low when the store's threshold is zero", () => {
    setLowStockThreshold(0);

    expect(mountChip({ isInStock: true, quantity: 1, showLowStock: true }).text()).toBe("In stock: 1");
  });

  it.each([
    { quantity: DEFAULT_LOW_STOCK_THRESHOLD, text: `Low stock: ${DEFAULT_LOW_STOCK_THRESHOLD}` },
    { quantity: DEFAULT_LOW_STOCK_THRESHOLD + 1, text: `In stock: ${DEFAULT_LOW_STOCK_THRESHOLD + 1}` },
  ])("reads $quantity as $text when the backend does not publish the threshold", ({ quantity, text }) => {
    expect(mountChip({ isInStock: true, quantity, showLowStock: true }).text()).toBe(text);
  });

  it("caps the count it names and wraps it in a narrow column", () => {
    const chip = mountChip({ isInStock: true, quantity: MAX_DISPLAY_IN_STOCK_QUANTITY + 1 });

    expect(chip.text()).toBe(`In stock: ${MAX_DISPLAY_IN_STOCK_QUANTITY}+`);
    expect(chip.props("nowrap")).toBe(false);
  });

  it("leaves the count bare without text, titled In stock: N", () => {
    const chip = mountChip({ isInStock: true, quantity: 142, textEnabled: false });

    expect(chip.get(".in-stock__count [aria-hidden='true']").text()).toBe("142");
    expect(chip.attributes("title")).toBe("In stock: 142");
  });

  it("names the bare count to a screen reader", () => {
    const chip = mountChip({ isInStock: true, quantity: 142, textEnabled: false });

    expect(chip.get(".in-stock__spoken").text()).toBe("In stock: 142");
  });

  it("reads In stock when the count is unknown", () => {
    const chip = mountChip({ isInStock: true, quantity: null, showLowStock: true });

    expect(chip.text()).toBe("In stock");
    expect(chip.props("color")).toBe("success");
  });

  it("reads In stock, not a low count, when the count is zero", () => {
    const chip = mountChip({ isInStock: true, quantity: 0, showLowStock: true });

    expect(chip.text()).toBe("In stock");
    expect(chip.props("color")).toBe("success");
  });
});
