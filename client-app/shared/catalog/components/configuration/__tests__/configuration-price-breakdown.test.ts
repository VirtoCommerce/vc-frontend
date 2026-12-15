import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import ConfigurationPriceBreakdown from "../configuration-price-breakdown.vue";
import type { PriceType } from "@/core/api/graphql/types";

const mocks = vi.hoisted(() => ({
  configuredLineItem: undefined as unknown as { value: { extendedPrice?: { amount: number } } | undefined },
  loading: undefined as unknown as { value: boolean },
}));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ n: (value: number) => `$${value.toFixed(2)}` }),
}));

vi.mock("@/shared/catalog/composables", () => ({
  useConfigurableProduct: () => ({ configuredLineItem: mocks.configuredLineItem, loading: mocks.loading }),
}));

const basePrice = { actual: { amount: 100, formattedAmount: "$100.00" } } as PriceType;

function mountBreakdown(props: { basePrice?: PriceType } = { basePrice }) {
  return mount(ConfigurationPriceBreakdown, {
    props: { productId: "configurable-product", ...props },
    global: {
      components: {
        VcPriceDisplay: {
          props: ["value"],
          template: '<span class="price">{{ value.formattedAmount }}</span>',
        },
        VcLoaderOverlay: { template: '<div class="loader-overlay" />' },
      },
      stubs: {
        "i18n-t": { template: '<div><slot name="base" /> + <slot name="options" /></div>' },
      },
    },
  });
}

describe("ConfigurationPriceBreakdown", () => {
  beforeEach(() => {
    mocks.configuredLineItem = ref(undefined);
    mocks.loading = ref(false);
  });

  it("shows the base price and what the chosen options add to it", () => {
    mocks.configuredLineItem.value = { extendedPrice: { amount: 142 } };

    const prices = mountBreakdown()
      .findAll(".price")
      .map((price) => price.text());

    expect(prices).toEqual(["$100.00", "$42.00"]);
  });

  it("shows zero for options when the configuration costs the base price", () => {
    mocks.configuredLineItem.value = { extendedPrice: { amount: 100 } };

    expect(mountBreakdown().findAll(".price")[1].text()).toBe("$0.00");
  });

  it("renders nothing when the configuration costs less than the base", () => {
    mocks.configuredLineItem.value = { extendedPrice: { amount: 90 } };

    expect(mountBreakdown().text()).toBe("");
  });

  it("keeps the last prices under a loader while the price is being recalculated", () => {
    mocks.configuredLineItem.value = { extendedPrice: { amount: 142 } };
    mocks.loading.value = true;

    const wrapper = mountBreakdown();

    expect(wrapper.findAll(".price").map((price) => price.text())).toEqual(["$100.00", "$42.00"]);
    expect(wrapper.find(".loader-overlay").exists()).toBe(true);
  });

  it("renders nothing before the configured price is known", () => {
    expect(mountBreakdown().find('[data-test-id="configuration-price-breakdown"]').exists()).toBe(false);
    expect(mountBreakdown().text()).toBe("");
  });

  it("renders nothing without a base price", () => {
    mocks.configuredLineItem.value = { extendedPrice: { amount: 142 } };

    expect(mountBreakdown({}).text()).toBe("");
  });
});
