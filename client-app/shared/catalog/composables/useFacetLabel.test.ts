import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, ref } from "vue";
import { createI18n } from "@/i18n";
import enMessages from "../../../../locales/en.json";
import { useFacetLabel } from "./useFacetLabel";
import type { FacetItemType } from "@/core/types";

const mocks = vi.hoisted(() => ({
  currencyCode: "USD",
  loyaltyCurrencyCode: undefined as string | undefined,
}));

vi.mock("@/core/composables/useCurrency", () => ({
  useCurrency: () => ({ currentCurrency: ref({ code: mocks.currencyCode, symbol: "$" }) }),
}));

vi.mock("./useLoyaltyCatalogCurrency", () => ({
  useLoyaltyCatalogCurrency: () => ref(mocks.loyaltyCurrencyCode),
}));

function createFacet(paramName: string, label: string): FacetItemType {
  return { type: "range", paramName, label, values: [] };
}

function facetLabel(facet: FacetItemType): string {
  const i18n = createI18n("en", "USD");
  i18n.global.setLocaleMessage("en", enMessages);

  let result = "";

  mount(
    defineComponent({
      setup() {
        result = useFacetLabel(ref(facet)).value;
        return () => null;
      },
    }),
    { global: { plugins: [i18n] } },
  ).unmount();

  return result;
}

describe("useFacetLabel", () => {
  beforeEach(() => {
    mocks.currencyCode = "USD";
    mocks.loyaltyCurrencyCode = undefined;
  });

  it("translates the bare price label and names the currency", () => {
    expect(facetLabel(createFacet("price", "price"))).toBe("Price (USD)");
  });

  it("names the loyalty catalog's currency", () => {
    mocks.loyaltyCurrencyCode = "PTS";

    expect(facetLabel(createFacet("price", "price"))).toBe("Price (PTS)");
  });

  it("keeps a label the store set, adding the currency", () => {
    expect(facetLabel(createFacet("price", "Cost"))).toBe("Cost (USD)");
  });

  it("keeps the label of any other facet unchanged", () => {
    expect(facetLabel(createFacet("color", "Color"))).toBe("Color");
  });
});
