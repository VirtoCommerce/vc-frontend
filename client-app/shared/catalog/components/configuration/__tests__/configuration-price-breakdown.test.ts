import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import ConfigurationPriceBreakdown from "../configuration-price-breakdown.vue";
import type { PriceType } from "@/core/api/graphql/types";

type MoneyMockType = { amount: number; formattedAmount: string };

const basePrice = { actual: { amount: 100, formattedAmount: "$100.00" } } as PriceType;

const BASE = '[data-test-id="configuration-base-price"]';
const OPTIONS = '[data-test-id="configuration-options-price"]';

function money(amount: number): MoneyMockType {
  return { amount, formattedAmount: `$${amount.toFixed(2)}` };
}

function mountBreakdown(props: { basePrice?: PriceType; optionsPrice?: MoneyMockType | null; loading?: boolean } = {}) {
  return mount(ConfigurationPriceBreakdown, {
    props: { basePrice, ...props } as InstanceType<typeof ConfigurationPriceBreakdown>["$props"],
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
  it("shows the base price and the options price in rows", () => {
    const wrapper = mountBreakdown({ optionsPrice: money(42) });

    expect(getRowValue(wrapper, BASE)).toBe("$100.00");
    expect(getRowValue(wrapper, OPTIONS)).toBe("+ $42.00");
  });

  it("shows zero options without a sign", () => {
    expect(getRowValue(mountBreakdown({ optionsPrice: money(0) }), OPTIONS)).toBe("$0.00");
  });

  it("renders nothing when the server returns no options price", () => {
    expect(mountBreakdown({ optionsPrice: null }).text()).toBe("");
  });

  it("keeps the last prices under a loader while the price is being recalculated", () => {
    const wrapper = mountBreakdown({ optionsPrice: money(42), loading: true });

    expect(getRowValue(wrapper, OPTIONS)).toBe("+ $42.00");
    expect(wrapper.find('[data-test-id="loader-overlay"]').exists()).toBe(true);
  });

  it("renders nothing before the configured price is known", () => {
    expect(mountBreakdown().find('[data-test-id="configuration-price-breakdown"]').exists()).toBe(false);
  });

  it("renders nothing without a base price", () => {
    expect(mountBreakdown({ basePrice: undefined, optionsPrice: money(42) }).text()).toBe("");
  });
});
