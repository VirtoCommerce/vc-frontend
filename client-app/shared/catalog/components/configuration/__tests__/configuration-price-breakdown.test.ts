import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import ConfigurationPriceBreakdown from "../configuration-price-breakdown.vue";
import type { PriceType } from "@/core/api/graphql/types";

type MoneyMockType = { amount: number; formattedAmount: string };

const mocks = vi.hoisted(() => ({
  configuredLineItem: undefined as unknown as {
    value: { optionsPrice?: MoneyMockType | null; discountAmount?: MoneyMockType | null } | undefined;
  },
  loading: undefined as unknown as { value: boolean },
}));

vi.mock("@/shared/catalog/composables", () => ({
  useConfigurableProduct: () => ({ configuredLineItem: mocks.configuredLineItem, loading: mocks.loading }),
}));

const basePrice = { actual: { amount: 100, formattedAmount: "$100.00" } } as PriceType;

const BASE = '[data-test-id="configuration-base-price"]';
const OPTIONS = '[data-test-id="configuration-options-price"]';
const DISCOUNT = '[data-test-id="configuration-discount"]';

function money(amount: number): MoneyMockType {
  return { amount, formattedAmount: `$${amount.toFixed(2)}` };
}

function mountBreakdown(props: { basePrice?: PriceType } = { basePrice }) {
  return mount(ConfigurationPriceBreakdown, {
    props: { productId: "configurable-product", ...props },
    global: {
      components: {
        VcPriceDisplay: {
          props: ["value"],
          template: "<span>{{ value.formattedAmount }}</span>",
        },
        VcLoaderOverlay: { template: '<div data-test-id="loader-overlay" />' },
      },
      mocks: { $t: (key: string) => key },
    },
  });
}

function getRowValue(wrapper: ReturnType<typeof mountBreakdown>, selector: string) {
  return wrapper.get(selector).element.parentElement?.textContent?.replace(/\s+/g, " ").trim();
}

describe("ConfigurationPriceBreakdown", () => {
  beforeEach(() => {
    mocks.configuredLineItem = ref(undefined);
    mocks.loading = ref(false);
  });

  it("shows the base price, the options price and the discount from the server in rows", () => {
    mocks.configuredLineItem.value = { optionsPrice: money(42), discountAmount: money(5) };

    const wrapper = mountBreakdown();

    expect(getRowValue(wrapper, BASE)).toBe("$100.00");
    expect(getRowValue(wrapper, OPTIONS)).toBe("+ $42.00");
    expect(getRowValue(wrapper, DISCOUNT)).toBe("- $5.00");
  });

  it("shows zero options and zero discount without a sign", () => {
    mocks.configuredLineItem.value = { optionsPrice: money(0), discountAmount: money(0) };

    const wrapper = mountBreakdown();

    expect(getRowValue(wrapper, OPTIONS)).toBe("$0.00");
    expect(getRowValue(wrapper, DISCOUNT)).toBe("$0.00");
  });

  it("leaves out the discount row when the server returns no discount", () => {
    mocks.configuredLineItem.value = { optionsPrice: money(42), discountAmount: null };

    const wrapper = mountBreakdown();

    expect(wrapper.find(OPTIONS).exists()).toBe(true);
    expect(wrapper.find(DISCOUNT).exists()).toBe(false);
  });

  it("renders nothing when the server returns no options price", () => {
    mocks.configuredLineItem.value = { optionsPrice: null, discountAmount: money(0) };

    expect(mountBreakdown().text()).toBe("");
  });

  it("keeps the last prices under a loader while the price is being recalculated", () => {
    mocks.configuredLineItem.value = { optionsPrice: money(42), discountAmount: money(0) };
    mocks.loading.value = true;

    const wrapper = mountBreakdown();

    expect(getRowValue(wrapper, OPTIONS)).toBe("+ $42.00");
    expect(wrapper.find('[data-test-id="loader-overlay"]').exists()).toBe(true);
  });

  it("renders nothing before the configured price is known", () => {
    expect(mountBreakdown().find('[data-test-id="configuration-price-breakdown"]').exists()).toBe(false);
  });

  it("renders nothing without a base price", () => {
    mocks.configuredLineItem.value = { optionsPrice: money(42), discountAmount: money(0) };

    expect(mountBreakdown({}).text()).toBe("");
  });
});
