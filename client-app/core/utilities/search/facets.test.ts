// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { ref } from "vue";
import { FacetTypes } from "@/core/api/graphql/types";
import {
  getFilterExpressionFromFacetRange,
  getFilterExpressionForCategorySubtree,
  getFilterExpressionForZeroPrice,
  getFilterExpressionForInStock,
  getFilterExpressionForInStockVariations,
  getFilterExpressionForAvailableIn,
  getFilterExpressionForBarcode,
  getFilterExpressionForBrand,
  getFilterExpressionFromFacets,
  generateFilterExpressionFromFilters,
  escapeFilterSyntaxValue,
  toSearchPhrase,
  toSearchPhraseKeyword,
  termFacetToCommonFacet,
  rangeFacetToCommonFacet,
} from "@/core/utilities";
import type { RangeFacet, TermFacet, SearchProductFilterResult } from "@/core/api/graphql/types";
import type { FacetItemType } from "@/core/types";

vi.mock("@/core/globals", () => ({
  globals: {
    i18n: {
      global: {
        d: (date: Date) => date.toISOString().split("T")[0],
        t: (key: string) => {
          switch (key) {
            case "common.labels.true_property":
              return "Yes";
            case "common.labels.false_property":
              return "No";
            default:
              return key;
          }
        },
      },
    },
  },
}));

vi.mock("@/core/utilities/date", () => ({
  isDateString: vi.fn().mockReturnValue(false),
}));

describe("escapeFilterSyntaxValue", () => {
  it("returns a plain value unchanged", () => {
    expect(escapeFilterSyntaxValue("acme")).toBe("acme");
  });

  it("escapes double quotes", () => {
    expect(escapeFilterSyntaxValue('acme "corp"')).toBe('acme \\"corp\\"');
  });

  it("escapes backslashes", () => {
    expect(escapeFilterSyntaxValue("acme\\corp")).toBe("acme\\\\corp");
  });

  it("escapes a backslash immediately before a quote without under- or double-escaping", () => {
    // Regression test: escaping quotes before backslashes would turn `\"` into `\\"`,
    // leaving the quote unescaped and breaking out of the surrounding quoted string.
    expect(escapeFilterSyntaxValue('acme\\"corp')).toBe('acme\\\\\\"corp');
  });
});

describe("getFilterExpressionFromFacetRange", () => {
  it.each`
    from    | to      | includeFrom | includeTo | expectedString
    ${null} | ${-1.2} | ${true}     | ${false}  | ${"[TO -1.2)"}
    ${null} | ${0}    | ${true}     | ${false}  | ${"[TO 0)"}
    ${null} | ${1.2}  | ${true}     | ${false}  | ${"[TO 1.2)"}
    ${-1.2} | ${null} | ${true}     | ${false}  | ${"[-1.2 TO)"}
    ${0}    | ${null} | ${true}     | ${false}  | ${"[0 TO)"}
    ${0}    | ${null} | ${false}    | ${true}   | ${"(0 TO]"}
    ${0}    | ${null} | ${false}    | ${false}  | ${"(0 TO)"}
    ${1.2}  | ${null} | ${true}     | ${false}  | ${"[1.2 TO)"}
    ${-1.2} | ${0}    | ${true}     | ${false}  | ${"[-1.2 TO 0)"}
    ${0}    | ${1.2}  | ${true}     | ${false}  | ${"[0 TO 1.2)"}
    ${-1.2} | ${1.2}  | ${true}     | ${false}  | ${"[-1.2 TO 1.2)"}
  `(
    "{from: $from, to: $to, includeFrom: $includeFrom, includeTo: $includeTo} -> $expectedString",
    ({ from, to, includeFrom, includeTo, expectedString }) => {
      const facetRange = {
        from,
        to,
        includeFrom,
        includeTo,
      };

      const actualString = getFilterExpressionFromFacetRange(facetRange);

      expect(actualString).toEqual(expectedString);
    },
  );
});

describe("getFilterExpressionForCategorySubtree", () => {
  it.each`
    catalogId     | categoryId     | expected
    ${"catalog1"} | ${undefined}   | ${"category.subtree:catalog1"}
    ${"catalog1"} | ${"category1"} | ${"category.subtree:catalog1/category1"}
  `("with catalogId: $catalogId, categoryId: $categoryId -> $expected", ({ catalogId, categoryId, expected }) => {
    const result = getFilterExpressionForCategorySubtree({ catalogId, categoryId });
    expect(result).toBe(expected);
  });
});

describe("getFilterExpressionForZeroPrice", () => {
  it.each`
    value    | currencyCode | expected
    ${true}  | ${undefined} | ${""}
    ${false} | ${undefined} | ${"price:(0 TO)"}
    ${true}  | ${"USD"}     | ${""}
    ${false} | ${"USD"}     | ${"price.USD:(0 TO)"}
  `("with value: $value, currencyCode: $currencyCode -> $expected", ({ value, currencyCode, expected }) => {
    const result = getFilterExpressionForZeroPrice(ref(value), currencyCode);
    expect(result).toBe(expected);
  });
});

describe("getFilterExpressionForInStock", () => {
  it.each`
    value    | expected
    ${true}  | ${"inStock:true"}
    ${false} | ${""}
  `("with value: $value -> $expected", ({ value, expected }) => {
    const result = getFilterExpressionForInStock(ref(value));
    expect(result).toBe(expected);
  });
});

describe("getFilterExpressionForInStockVariations", () => {
  it.each`
    value    | expected
    ${true}  | ${"inStock_variations:true"}
    ${false} | ${""}
  `("with value: $value -> $expected", ({ value, expected }) => {
    const result = getFilterExpressionForInStockVariations(ref(value));
    expect(result).toBe(expected);
  });
});

describe("getFilterExpressionForAvailableIn", () => {
  it.each`
    branches                  | expected
    ${[]}                     | ${""}
    ${["branch1"]}            | ${'available_in:"branch1"'}
    ${["branch1", "branch2"]} | ${'available_in:"branch1","branch2"'}
  `("with branches: $branches -> $expected", ({ branches, expected }) => {
    const result = getFilterExpressionForAvailableIn(ref(branches));
    expect(result).toBe(expected);
  });

  it("escapes quotes and backslashes in branch ids", () => {
    const result = getFilterExpressionForAvailableIn(ref(['branch"1', "branch\\2"]));
    expect(result).toBe('available_in:"branch\\"1","branch\\\\2"');
  });
});

describe("getFilterExpressionForBrand", () => {
  it.each`
    brandName    | expected
    ${undefined} | ${""}
    ${""}        | ${""}
    ${"Acme"}    | ${'"BRAND":"Acme"'}
  `("with brandName: $brandName -> $expected", ({ brandName, expected }) => {
    const result = getFilterExpressionForBrand(brandName === undefined ? undefined : ref(brandName));
    expect(result).toBe(expected);
  });

  it("escapes quotes and backslashes in the brand name", () => {
    const result = getFilterExpressionForBrand(ref('Acme "Pro"\\'));
    expect(result).toBe('"BRAND":"Acme \\"Pro\\"\\\\"');
  });
});

describe("getFilterExpressionForBarcode", () => {
  it.each`
    value              | expected
    ${undefined}       | ${""}
    ${""}              | ${""}
    ${"4006381333931"} | ${'barcode:"4006381333931"'}
  `("with value: $value -> $expected", ({ value, expected }) => {
    const result = getFilterExpressionForBarcode(value === undefined ? undefined : ref(value));
    expect(result).toBe(expected);
  });

  it("accepts a plain string", () => {
    expect(getFilterExpressionForBarcode("4006381333931")).toBe('barcode:"4006381333931"');
  });

  // A scanned payload is arbitrary text, so quotes and backslashes must not break out of the term.
  it("escapes quotes and backslashes in the scanned value", () => {
    expect(getFilterExpressionForBarcode('400"63\\81')).toBe('barcode:"400\\"63\\\\81"');
  });
});

describe("getFilterExpressionFromFacets", () => {
  it.each`
    facets                                                                                                                                                                                                                                                             | expected
    ${[]}                                                                                                                                                                                                                                                              | ${""}
    ${[{ type: "terms", paramName: "color", label: "Color", values: [{ selected: true, value: "red", label: "Red", count: 1 }] }]}                                                                                                                                     | ${'"color":"red"'}
    ${[{ type: "range", paramName: "price", label: "Price", values: [{ selected: true, value: "[0 TO 100]", label: "0-100", count: 1 }] }]}                                                                                                                            | ${'"price":[0 TO 100]'}
    ${[{ type: "terms", paramName: "color", label: "Color", values: [{ selected: true, value: "red", label: "Red", count: 1 }] }, { type: "range", paramName: "price", label: "Price", values: [{ selected: true, value: "[0 TO 100]", label: "0-100", count: 1 }] }]} | ${'"color":"red" "price":[0 TO 100]'}
  `("with facets: $facets -> $expected", ({ facets, expected }: { facets: FacetItemType[]; expected: string }) => {
    const result = getFilterExpressionFromFacets(ref(facets));
    expect(result).toBe(expected);
  });

  it("handles special characters in facet values", () => {
    const facets: FacetItemType[] = [
      {
        type: "terms",
        paramName: "color",
        label: "Color",
        values: [{ selected: true, value: 'red"blue', label: "Red Blue", count: 1 }],
      },
    ];
    const result = getFilterExpressionFromFacets(ref(facets));
    expect(result).toBe('"color":"red\\"blue"');
  });

  it("skips facets with no selected values", () => {
    const facets: FacetItemType[] = [
      {
        type: "terms",
        paramName: "color",
        label: "Color",
        values: [
          { selected: false, value: "red", label: "Red", count: 1 },
          { selected: false, value: "blue", label: "Blue", count: 1 },
        ],
      },
      {
        type: "terms",
        paramName: "size",
        label: "Size",
        values: [{ selected: true, value: "M", label: "Medium", count: 1 }],
      },
    ];
    const result = getFilterExpressionFromFacets(ref(facets));
    expect(result).toBe('"size":"M"');
  });
});

describe("termFacetToCommonFacet", () => {
  it("converts term facet to common facet", () => {
    const termFacet: TermFacet = {
      name: "color",
      label: "Color",
      facetType: FacetTypes.Terms,
      terms: [
        { term: "red", count: 5, label: "Red", isSelected: true },
        { term: "blue", count: 3, label: "Blue", isSelected: false },
      ],
    };

    const result = termFacetToCommonFacet(termFacet);
    expect(result).toEqual({
      type: "terms",
      label: "Color",
      paramName: "color",
      values: [
        { value: "blue", count: 3, label: "Blue", selected: false },
        { value: "red", count: 5, label: "Red", selected: true },
      ],
    });
  });

  it("handles date values with proper formatting", () => {
    const termFacet: TermFacet = {
      name: "createdDate",
      label: "Creation Date",
      facetType: FacetTypes.Terms,
      terms: [
        { term: "2024-01-01", count: 5, label: "2024-01-01", isSelected: true },
        { term: "2024-02-01", count: 3, label: "2024-02-01", isSelected: false },
      ],
    };

    const result = termFacetToCommonFacet(termFacet);
    expect(result).toEqual({
      type: "terms",
      label: "Creation Date",
      paramName: "createdDate",
      values: [
        { value: "2024-01-01", count: 5, label: "2024-01-01", selected: true },
        { value: "2024-02-01", count: 3, label: "2024-02-01", selected: false },
      ],
    });
  });

  it("formats boolean labels using the i18n translator", () => {
    const termFacet: TermFacet = {
      name: "isActive",
      label: "Active Status",
      facetType: FacetTypes.Terms,
      terms: [
        { term: "true", count: 5, label: "true", isSelected: true },
        { term: "false", count: 3, label: "false", isSelected: false },
      ],
    };

    const result = termFacetToCommonFacet(termFacet);
    expect(result).toEqual({
      type: "terms",
      label: "Active Status",
      paramName: "isActive",
      values: [
        { value: "false", count: 3, label: "No", selected: false },
        { value: "true", count: 5, label: "Yes", selected: true },
      ],
    });
  });
});

describe("rangeFacetToCommonFacet", () => {
  it("converts range facet to common facet", () => {
    const rangeFacet: RangeFacet = {
      name: "price",
      label: "Price",
      facetType: FacetTypes.Range,
      ranges: [
        {
          from: 0,
          to: 100,
          count: 5,
          label: "0-100",
          isSelected: true,
          includeFrom: true,
          includeTo: true,
          max: 100,
          min: 0,
          total: 5,
        },
        {
          from: 100,
          to: 200,
          count: 3,
          label: "100-200",
          isSelected: false,
          includeFrom: true,
          includeTo: true,
          max: 200,
          min: 100,
          total: 3,
        },
      ],
    };

    const result = rangeFacetToCommonFacet(rangeFacet);
    expect(result).toEqual({
      type: "range",
      label: "Price",
      paramName: "price",
      values: [
        {
          value: "[0 TO 100]",
          count: 5,
          label: "0-100",
          selected: true,
          from: 0,
          to: 100,
          includeFrom: true,
          includeTo: true,
        },
        {
          value: "[100 TO 200]",
          count: 3,
          label: "100-200",
          selected: false,
          from: 100,
          to: 200,
          includeFrom: true,
          includeTo: true,
        },
      ],
    });
  });
});

describe("generateFilterExpressionFromFilters", () => {
  it("returns empty string for empty filters array", () => {
    const filters: SearchProductFilterResult[] = [];
    const result = generateFilterExpressionFromFilters(filters);
    expect(result).toBe("");
  });

  it("handles term filters with single value", () => {
    const filters: SearchProductFilterResult[] = [
      {
        name: "color",
        filterType: "term",
        isGenerated: false,
        termValues: [
          {
            value: "red",
            label: "Red",
          },
        ],
      },
    ];
    const result = generateFilterExpressionFromFilters(filters);
    expect(result).toBe('"color":"red"');
  });

  it("handles term filters with multiple values", () => {
    const filters: SearchProductFilterResult[] = [
      {
        name: "color",
        filterType: "term",
        isGenerated: false,
        termValues: [
          {
            value: "red",
            label: "Red",
          },
          {
            value: "blue",
            label: "Blue",
          },
        ],
      },
    ];
    const result = generateFilterExpressionFromFilters(filters);
    expect(result).toBe('"color":"red","blue"');
  });

  it("handles range filters with single range", () => {
    const filters: SearchProductFilterResult[] = [
      {
        name: "price",
        filterType: "range",
        isGenerated: false,
        rangeValues: [
          {
            lower: "0",
            upper: "100",
            includeLowerBound: true,
            includeUpperBound: true,
          },
        ],
      },
    ];
    const result = generateFilterExpressionFromFilters(filters);
    expect(result).toBe('"price":[0 TO 100]');
  });

  it("handles range filters with multiple ranges", () => {
    const filters: SearchProductFilterResult[] = [
      {
        name: "price",
        filterType: "range",
        isGenerated: false,
        rangeValues: [
          {
            lower: "0",
            upper: "100",
            includeLowerBound: true,
            includeUpperBound: false,
          },
          {
            lower: "200",
            upper: "300",
            includeLowerBound: false,
            includeUpperBound: true,
          },
        ],
      },
    ];
    const result = generateFilterExpressionFromFilters(filters);
    expect(result).toBe('"price":[0 TO 100),(200 TO 300]');
  });

  it("handles range filters with open-ended ranges", () => {
    const filters: SearchProductFilterResult[] = [
      {
        name: "price",
        filterType: "range",
        isGenerated: false,
        rangeValues: [
          {
            lower: "50",
            upper: undefined,
            includeLowerBound: true,
            includeUpperBound: false,
          },
          {
            lower: undefined,
            upper: "100",
            includeLowerBound: false,
            includeUpperBound: true,
          },
        ],
      },
    ];
    const result = generateFilterExpressionFromFilters(filters);
    expect(result).toBe('"price":[50 TO),(TO 100]');
  });

  it("handles mixed term and range filters", () => {
    const filters: SearchProductFilterResult[] = [
      {
        name: "color",
        filterType: "term",
        isGenerated: false,
        termValues: [
          {
            value: "red",
            label: "Red",
          },
          {
            value: "blue",
            label: "Blue",
          },
        ],
      },
      {
        name: "price",
        filterType: "range",
        isGenerated: false,
        rangeValues: [
          {
            lower: "0",
            upper: "100",
            includeLowerBound: true,
            includeUpperBound: true,
          },
        ],
      },
    ];
    const result = generateFilterExpressionFromFilters(filters);
    expect(result).toBe('"color":"red","blue" "price":[0 TO 100]');
  });

  it("handles special characters in term values", () => {
    const filters: SearchProductFilterResult[] = [
      {
        name: "description",
        filterType: "term",
        isGenerated: false,
        termValues: [
          {
            value: 'text with "quotes"',
            label: "Text with quotes",
          },
          {
            value: "text with \\backslashes\\",
            label: "Text with backslashes",
          },
        ],
      },
    ];
    const result = generateFilterExpressionFromFilters(filters);
    expect(result).toBe('"description":"text with \\"quotes\\"","text with \\\\backslashes\\\\"');
  });

  it("handles filters with empty termValues and rangeValues", () => {
    const filters: SearchProductFilterResult[] = [
      {
        name: "color",
        filterType: "term",
        isGenerated: false,
        termValues: [],
      },
      {
        name: "price",
        filterType: "range",
        isGenerated: false,
        rangeValues: [],
      },
    ];
    const result = generateFilterExpressionFromFilters(filters);
    expect(result).toBe("");
  });

  it("handles filters with undefined termValues and rangeValues", () => {
    const filters: SearchProductFilterResult[] = [
      {
        name: "color",
        filterType: "term",
        isGenerated: false,
        termValues: undefined,
      },
      {
        name: "price",
        filterType: "range",
        isGenerated: false,
        rangeValues: undefined,
      },
    ];
    const result = generateFilterExpressionFromFilters(filters);
    expect(result).toBe("");
  });

  it("handles complex range filters with different bracket combinations", () => {
    const filters: SearchProductFilterResult[] = [
      {
        name: "price",
        filterType: "range",
        isGenerated: false,
        rangeValues: [
          {
            lower: "0",
            upper: "100",
            includeLowerBound: true,
            includeUpperBound: true,
          },
          {
            lower: "100",
            upper: "200",
            includeLowerBound: false,
            includeUpperBound: false,
          },
          {
            lower: "200",
            upper: "300",
            includeLowerBound: true,
            includeUpperBound: false,
          },
          {
            lower: "300",
            upper: "400",
            includeLowerBound: false,
            includeUpperBound: true,
          },
        ],
      },
    ];
    const result = generateFilterExpressionFromFilters(filters);
    expect(result).toBe('"price":[0 TO 100],(100 TO 200),[200 TO 300),(300 TO 400]');
  });

  it("handles multiple filters with different types", () => {
    const filters: SearchProductFilterResult[] = [
      {
        name: "brand",
        filterType: "term",
        isGenerated: false,
        termValues: [
          {
            value: "Nike",
            label: "Nike",
          },
        ],
      },
      {
        name: "category",
        filterType: "term",
        isGenerated: false,
        termValues: [
          {
            value: "shoes",
            label: "Shoes",
          },
          {
            value: "sports",
            label: "Sports",
          },
        ],
      },
      {
        name: "price",
        filterType: "range",
        isGenerated: false,
        rangeValues: [
          {
            lower: "50",
            upper: "200",
            includeLowerBound: true,
            includeUpperBound: false,
          },
        ],
      },
      {
        name: "size",
        filterType: "range",
        isGenerated: false,
        rangeValues: [
          {
            lower: "7",
            upper: "12",
            includeLowerBound: true,
            includeUpperBound: true,
          },
        ],
      },
    ];
    const result = generateFilterExpressionFromFilters(filters);
    expect(result).toBe('"brand":"Nike" "category":"shoes","sports" "price":[50 TO 200) "size":[7 TO 12]');
  });
});

describe("toSearchPhraseKeyword", () => {
  it("keeps a plain SKU as it is", () => {
    expect(toSearchPhraseKeyword("8010798")).toBe("8010798");
    expect(toSearchPhraseKeyword("AB-12.5/x_2")).toBe("AB-12.5/x_2");
  });

  it("quotes a value the search would read as a field filter", () => {
    expect(toSearchPhraseKeyword("PART:100")).toBe('"PART:100"');
  });

  it("quotes values with brackets, spaces or other syntax characters", () => {
    expect(toSearchPhraseKeyword("A(1)")).toBe('"A(1)"');
    expect(toSearchPhraseKeyword("Wine glass")).toBe('"Wine glass"');
    expect(toSearchPhraseKeyword("#42")).toBe('"#42"');
  });

  it("quotes a value that is a search operator", () => {
    expect(toSearchPhraseKeyword("OR")).toBe('"OR"');
    expect(toSearchPhraseKeyword("TO")).toBe('"TO"');
  });

  it("escapes quotes and backslashes inside the quoted value", () => {
    expect(toSearchPhraseKeyword('12" pipe')).toBe('"12\\" pipe"');
    expect(toSearchPhraseKeyword("A\\B")).toBe('"A\\\\B"');
  });
});

describe("toSearchPhrase", () => {
  it("keeps plain words as they are", () => {
    expect(toSearchPhrase("cola  crate")).toBe("cola crate");
  });

  it("quotes only the words with syntax characters", () => {
    expect(toSearchPhrase('1" Steel Bolt')).toBe(String.raw`"1\"" Steel Bolt`);
    expect(toSearchPhrase("[Crate] Bomonti ALC.: 4.5% 50cl")).toBe('"[Crate]" Bomonti "ALC.:" "4.5%" 50cl');
  });

  it("drops the quotes typed around the whole text", () => {
    expect(toSearchPhrase('"Amstel 4x6"')).toBe("Amstel 4x6");
    expect(toSearchPhrase('"1" Steel Bolt"')).toBe(String.raw`"1\"" Steel Bolt`);
  });

  it("returns an empty phrase for blank text", () => {
    expect(toSearchPhrase("  ")).toBe("");
  });
});
