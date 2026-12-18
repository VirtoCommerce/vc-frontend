import { enableAutoUnmount, shallowMount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { createI18n } from "@/i18n";
import { LOW_STOCK_THRESHOLD } from "@/shared/catalog/constants/product";
import { uiKit } from "@/ui-kit";
import enMessages from "../../../../locales/en.json";
import InStock from "./in-stock.vue";

enableAutoUnmount(afterEach);

describe("in-stock chip", () => {
  function mountChip(props: InstanceType<typeof InStock>["$props"]) {
    const i18n = createI18n("en", "USD");
    i18n.global.setLocaleMessage("en", enMessages);

    return shallowMount(InStock, {
      props,
      global: { plugins: [i18n, uiKit], stubs: { VcChip: false }, renderStubDefaultSlot: true },
    }).getComponent({ name: "VcChip" });
  }

  it("reads a low count as any other when asked not to show low stock", () => {
    const chip = mountChip({ isInStock: true, quantity: LOW_STOCK_THRESHOLD });

    expect(chip.text()).toBe(String(LOW_STOCK_THRESHOLD));
    expect(chip.props("color")).toBe("success");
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
