import { enableAutoUnmount, shallowMount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed } from "vue";
import ProductEyebrow from "./product-eyebrow.vue";
import ProductOptionsBadge from "./product-options-badge.vue";
import PurchasedBeforeBadge from "./purchased-before-badge.vue";

const themeSettings = vi.hoisted(() => ({ vendor_enabled: false }));

vi.mock("@/core/composables/useThemeContext", () => ({
  useThemeContext: () => ({ themeContext: computed(() => ({ settings: themeSettings })) }),
}));

enableAutoUnmount(afterEach);

const plainProduct = { hasVariations: false, isConfigurable: false, isPurchased: false };

type EyebrowPropsType = InstanceType<typeof ProductEyebrow>["$props"];

function mountEyebrow(product: EyebrowPropsType["product"], props: Omit<EyebrowPropsType, "product"> = {}) {
  return shallowMount(ProductEyebrow, { props: { product, ...props } });
}

describe("ProductEyebrow", () => {
  beforeEach(() => {
    themeSettings.vendor_enabled = false;
  });

  it("names the product's maker", () => {
    const wrapper = mountEyebrow({ ...plainProduct, brandName: "Acme" });

    expect(wrapper.find("[data-test-id='product-eyebrow-maker']").text()).toBe("Acme");
  });

  it("names the vendor in a store that shows vendors", () => {
    themeSettings.vendor_enabled = true;

    const wrapper = mountEyebrow({ ...plainProduct, brandName: "Acme", vendor: { id: "1", name: "Vendor Ltd" } });

    expect(wrapper.find("[data-test-id='product-eyebrow-maker']").text()).toBe("Vendor Ltd");
  });

  it("passes the product's options to the options badge", () => {
    const wrapper = mountEyebrow({ ...plainProduct, hasVariations: true });

    expect(wrapper.getComponent(ProductOptionsBadge).props()).toEqual({ hasVariations: true, isConfigurable: false });
    expect(wrapper.find("[data-test-id='product-eyebrow-maker']").exists()).toBe(false);
  });

  it("marks a product bought before", () => {
    const wrapper = mountEyebrow({ ...plainProduct, isPurchased: true });

    expect(wrapper.getComponent(PurchasedBeforeBadge).props("size")).toBe("sm");
  });

  it("marks no product that was not bought before", () => {
    const wrapper = mountEyebrow({ ...plainProduct, brandName: "Acme" });

    expect(wrapper.findComponent(PurchasedBeforeBadge).exists()).toBe(false);
  });

  it("leaves the bought-before mark out when asked", () => {
    const wrapper = mountEyebrow({ ...plainProduct, isPurchased: true }, { hidePurchasedBadge: true });

    expect(wrapper.findComponent(PurchasedBeforeBadge).exists()).toBe(false);
    expect(wrapper.find("[data-test-id='product-eyebrow']").exists()).toBe(false);
  });

  it("renders nothing with nothing to show", () => {
    const wrapper = mountEyebrow(plainProduct);

    expect(wrapper.find("[data-test-id='product-eyebrow']").exists()).toBe(false);
  });

  it.each([
    ["a configurable product", { isConfigurable: true }],
    ["a product with variations", { hasVariations: true }],
    ["a product bought before", { isPurchased: true }],
  ])("renders for %s without a maker", (_, flags) => {
    const wrapper = mountEyebrow({ ...plainProduct, ...flags });

    expect(wrapper.find("[data-test-id='product-eyebrow']").exists()).toBe(true);
  });
});
