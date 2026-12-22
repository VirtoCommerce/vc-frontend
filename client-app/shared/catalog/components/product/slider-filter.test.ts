import { enableAutoUnmount, mount, shallowMount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { createI18n } from "@/i18n";
import { uiKit } from "@/ui-kit";
import enMessages from "../../../../../locales/en.json";
import SliderFilter from "./slider-filter.vue";
import type { FacetItemType } from "@/core/types";

const mocks = vi.hoisted(() => ({
  currencyCode: "USD",
  loyaltyCurrencyCode: undefined as string | undefined,
}));

vi.mock("@/core/composables/useCurrency", () => ({
  useCurrency: () => ({ currentCurrency: ref({ code: mocks.currencyCode, symbol: "$" }) }),
}));

vi.mock("@/shared/catalog/composables/useLoyaltyCatalogCurrency", () => ({
  useLoyaltyCatalogCurrency: () => ref(mocks.loyaltyCurrencyCode),
}));

enableAutoUnmount(afterEach);

function createFacet(paramName: string, label: string): FacetItemType {
  return { type: "range", paramName, label, values: [], statistics: { min: 3, max: 250 } };
}

function createI18nPlugin() {
  const i18n = createI18n("en", "USD");
  i18n.global.setLocaleMessage("en", enMessages);

  return i18n;
}

function widgetTitle(facet: FacetItemType): string {
  return shallowMount(SliderFilter, {
    props: { facet, mode: "collapsable" },
    global: { plugins: [createI18nPlugin(), uiKit] },
  })
    .getComponent({ name: "VcWidget" })
    .props("title") as string;
}

describe("slider-filter heading", () => {
  beforeEach(() => {
    mocks.currencyCode = "USD";
    mocks.loyaltyCurrencyCode = undefined;
  });

  it("names the current currency after the price in the drawer", () => {
    expect(widgetTitle(createFacet("price", "price"))).toBe("Price (USD)");
  });

  it("finds the price facet whatever the case of its name", () => {
    expect(widgetTitle(createFacet("PRICE", "price"))).toBe("Price (USD)");
  });

  it("names the loyalty catalog's currency, the one its search asks for", () => {
    mocks.loyaltyCurrencyCode = "PTS";

    expect(widgetTitle(createFacet("price", "price"))).toBe("Price (PTS)");
  });

  it("keeps a price label the store set", () => {
    expect(widgetTitle(createFacet("price", "Unit price"))).toBe("Unit price (USD)");
  });

  it("keeps the label of a range facet other than the price", () => {
    expect(widgetTitle(createFacet("weight", "Weight"))).toBe("Weight");
  });

  it("names the price in the shopper's language, not by the facet's field name, when no currency is known", () => {
    mocks.currencyCode = "";

    expect(widgetTitle(createFacet("price", "price"))).toBe("Price");
  });

  it("names the current currency on the toolbar's trigger", () => {
    const wrapper = mount(SliderFilter, {
      props: { facet: createFacet("price", "price"), mode: "dropdown" },
      global: { plugins: [createI18nPlugin(), uiKit], stubs: { VcSlider: true } },
    });

    expect(wrapper.get(".slider-filter-dropdown__trigger").text()).toBe("Price (USD)");
  });
});
