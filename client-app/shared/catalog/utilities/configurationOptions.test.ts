import { describe, expect, it, vi } from "vitest";
import { PropertyType, PropertyValueTypes } from "@/core/api/graphql/types";
import {
  filterOptions,
  getOptionActualPrice,
  getOptionColumns,
  getOptionFilterGroups,
  getOptionFilterValueLabel,
  getOptionListPrice,
  getOptionProperties,
  getProductOptions,
  getPropertyColumnId,
  isOptionIncluded,
  OPTION_PRICE_COLUMN_ID,
  OPTION_PRICE_FILTER_VALUES,
  sortOptions,
} from "./configurationOptions";
import type { OptionsType, OptionType } from "./configurationOptions";

vi.mock("@/core/globals", () => ({
  globals: {
    i18n: {
      global: {
        t: (key: string) => key,
        d: (value: Date) => value.toLocaleDateString("en-US", { timeZone: "UTC" }),
        n: (value: number) => value.toLocaleString("en-US"),
      },
    },
  },
}));

const BRAND = getPropertyColumnId("Brand");
const RIM = getPropertyColumnId("Rim");

function createOption(
  id: string,
  properties: Record<string, string> = {},
  { name = `Tyre ${id}`, price = 0, hidden = false }: { name?: string; price?: number; hidden?: boolean } = {},
): OptionType {
  return {
    id: `option-${id}`,
    isDefault: false,
    quantity: 1,
    salePrice: { amount: price },
    product: {
      id,
      name,
      properties: Object.entries(properties).map(([propertyName, value]) => ({
        id: propertyName,
        name: propertyName,
        label: propertyName,
        value,
        hidden,
        multivalue: false,
        propertyType: PropertyType.Product,
        propertyValueType: PropertyValueTypes.ShortText,
      })),
    },
  } as unknown as OptionType;
}

function createOptionWithValues(
  id: string,
  properties: [name: string, value: unknown, type?: PropertyValueTypes][],
): OptionType {
  const option = createOption(id);

  return {
    ...option,
    product: {
      ...option.product,
      properties: properties.map(([name, value, type = PropertyValueTypes.ShortText]) => ({
        id: name,
        name,
        label: name,
        value,
        hidden: false,
        multivalue: true,
        propertyType: PropertyType.Product,
        propertyValueType: type,
      })),
    },
  } as unknown as OptionType;
}

function ids(options: OptionsType): string[] {
  return options.map((option) => option.product?.id ?? "");
}

describe("getProductOptions", () => {
  it("keeps only the options that offer a product, in their order", () => {
    const first = createOption("1");
    const second = createOption("2");
    const textOption = { id: "option-text", text: "Engraving", product: null } as unknown as OptionType;

    expect(getProductOptions({ options: [first, textOption, second] })).toEqual([first, second]);
  });

  it("returns an empty list for a section without options", () => {
    expect(getProductOptions({ options: undefined })).toEqual([]);
  });
});

describe("getOptionProperties", () => {
  it("returns visible product properties and skips the layout property", () => {
    const option = createOption("a", { Brand: "Acme", VirtoFrontend_UI_Layout: "B2B" });

    expect([...getOptionProperties(option).keys()]).toEqual(["Brand"]);
  });

  it("skips hidden and empty properties", () => {
    expect(getOptionProperties(createOption("a", { Brand: "Acme" }, { hidden: true })).size).toBe(0);
    expect(getOptionProperties(createOption("a", { Brand: "  " })).size).toBe(0);
  });
});

describe("getOptionColumns", () => {
  it("returns only properties whose value differs between options, in order of appearance", () => {
    const options = [
      createOption("a", { Brand: "Acme", Rim: "16", Color: "Black" }),
      createOption("b", { Brand: "Acme", Rim: "17", Color: "Black" }),
    ];

    expect(getOptionColumns(options)).toEqual([{ id: RIM, title: "Rim" }]);
  });

  it("returns no columns when no property differs", () => {
    const options = [createOption("a", { Brand: "Acme" }), createOption("b", { Brand: "Acme" })];

    expect(getOptionColumns(options)).toEqual([]);
    expect(getOptionColumns([createOption("a"), createOption("b")])).toEqual([]);
  });

  it("treats a property missing on some options as a difference", () => {
    const options = [createOption("a", { Brand: "Acme" }), createOption("b")];

    expect(getOptionColumns(options)).toEqual([{ id: BRAND, title: "Brand" }]);
  });

  it("limits the number of columns", () => {
    const options = [
      createOption("a", { One: "1", Two: "1", Three: "1", Four: "1" }),
      createOption("b", { One: "2", Two: "2", Three: "2", Four: "2" }),
    ];

    expect(getOptionColumns(options)).toHaveLength(3);
    expect(getOptionColumns(options, 2).map(({ title }) => title)).toEqual(["One", "Two"]);
  });
});

describe("getOptionFilterGroups", () => {
  const options = [
    createOption("a", { Brand: "Acme", Rim: "16" }, { price: 0 }),
    createOption("b", { Brand: "Acme", Rim: "17" }, { price: 10 }),
    createOption("c", { Brand: "Zeta", Rim: "17" }, { price: 20 }),
    createOption("d", { Brand: "Zeta", Rim: "9" }, { price: 0 }),
  ];

  it("lists values with counts, numeric values in numeric order, and a price group last", () => {
    expect(getOptionFilterGroups(options)).toEqual([
      {
        id: BRAND,
        title: "Brand",
        values: [
          { value: "Acme", count: 2 },
          { value: "Zeta", count: 2 },
        ],
      },
      {
        id: RIM,
        title: "Rim",
        values: [
          { value: "9", count: 1 },
          { value: "16", count: 1 },
          { value: "17", count: 2 },
        ],
      },
      {
        id: OPTION_PRICE_COLUMN_ID,
        values: [
          { value: OPTION_PRICE_FILTER_VALUES.included, count: 2 },
          { value: OPTION_PRICE_FILTER_VALUES.extra, count: 2 },
        ],
      },
    ]);
  });

  it("skips properties with a single value and the price group when all options cost the same", () => {
    const sameBrand = [createOption("a", { Brand: "Acme" }), createOption("b", { Brand: "Acme" })];

    expect(getOptionFilterGroups(sameBrand)).toEqual([]);
  });

  it("counts against the search and the filters of the other groups only", () => {
    const groups = getOptionFilterGroups(options, { filters: { [BRAND]: ["Zeta"], [RIM]: ["17"] } });
    const brand = groups.find(({ id }) => id === BRAND);
    const rim = groups.find(({ id }) => id === RIM);

    expect(brand?.values).toEqual([
      { value: "Acme", count: 1 },
      { value: "Zeta", count: 1 },
    ]);
    expect(rim?.values).toEqual([
      { value: "9", count: 1 },
      { value: "16", count: 0 },
      { value: "17", count: 1 },
    ]);
    expect(getOptionFilterGroups(options, { search: "zeta" }).find(({ id }) => id === BRAND)?.values).toEqual([
      { value: "Acme", count: 0 },
      { value: "Zeta", count: 2 },
    ]);
  });
});

describe("multi-value properties", () => {
  const SEASON = getPropertyColumnId("Season");
  const options = [
    createOptionWithValues("a", [
      ["Season", "Summer"],
      ["Season", "All-season"],
    ]),
    createOptionWithValues("b", [["Season", "Summer"]]),
    createOptionWithValues("c", [["Season", "Winter"]]),
  ];

  it("shows all values in the column", () => {
    expect(getOptionProperties(options[0]).get("Season")?.value).toBe("Summer, All-season");
  });

  it("lists and counts each value as a filter value of its own", () => {
    expect(getOptionFilterGroups(options).find(({ id }) => id === SEASON)?.values).toEqual([
      { value: "All-season", count: 1 },
      { value: "Summer", count: 2 },
      { value: "Winter", count: 1 },
    ]);
  });

  it("matches an option by any of its values", () => {
    expect(ids(filterOptions(options, { filters: { [SEASON]: ["Summer"] } }))).toEqual(["a", "b"]);
  });
});

describe("filterOptions", () => {
  const options = [
    createOption("a", { Brand: "Acme", Rim: "16" }, { name: "Summer Grip", price: 0 }),
    createOption("b", { Brand: "Acme", Rim: "17" }, { name: "Winter Max", price: 10 }),
    createOption("c", { Brand: "Zeta" }, { name: "Winter Light", price: 20 }),
  ];

  it("returns every option for an empty search and no filters", () => {
    expect(ids(filterOptions(options))).toEqual(["a", "b", "c"]);
    expect(ids(filterOptions(options, { search: "   ", filters: {} }))).toEqual(["a", "b", "c"]);
    expect(ids(filterOptions(options, { filters: { [BRAND]: [] } }))).toEqual(["a", "b", "c"]);
  });

  it("searches the name and property values case-insensitively, all words required", () => {
    expect(ids(filterOptions(options, { search: "WINTER" }))).toEqual(["b", "c"]);
    expect(ids(filterOptions(options, { search: "acme 17" }))).toEqual(["b"]);
    expect(ids(filterOptions(options, { search: "nothing" }))).toEqual([]);
  });

  it("ORs values inside a group and ANDs groups", () => {
    expect(ids(filterOptions(options, { filters: { [BRAND]: ["Acme", "Zeta"] } }))).toEqual(["a", "b", "c"]);
    expect(ids(filterOptions(options, { filters: { [BRAND]: ["Acme"], [RIM]: ["17"] } }))).toEqual(["b"]);
  });

  it("does not match an option without the filtered property", () => {
    expect(ids(filterOptions(options, { filters: { [RIM]: ["16", "17"] } }))).toEqual(["a", "b"]);
  });

  it("filters by price group", () => {
    const included = { [OPTION_PRICE_COLUMN_ID]: [OPTION_PRICE_FILTER_VALUES.included] };
    const extra = { [OPTION_PRICE_COLUMN_ID]: [OPTION_PRICE_FILTER_VALUES.extra] };

    expect(ids(filterOptions(options, { filters: included }))).toEqual(["a"]);
    expect(ids(filterOptions(options, { filters: extra }))).toEqual(["b", "c"]);
  });

  it("keeps the selected option when the search and filters would hide it", () => {
    const result = filterOptions(options, {
      search: "winter",
      filters: { [BRAND]: ["Zeta"] },
      selectedProductId: "a",
    });

    expect(ids(result)).toEqual(["a", "c"]);
  });
});

describe("sortOptions", () => {
  it("does not change the source array", () => {
    const options = [createOption("a", {}, { price: 5 }), createOption("b", {}, { price: 1 })];

    sortOptions(options, { columnId: OPTION_PRICE_COLUMN_ID, direction: "asc" });

    expect(ids(options)).toEqual(["a", "b"]);
  });

  it("sorts prices numerically", () => {
    const options = [
      createOption("a", {}, { price: 100 }),
      createOption("b", {}, { price: 9 }),
      createOption("c", {}, { price: 20 }),
    ];

    expect(ids(sortOptions(options, { columnId: OPTION_PRICE_COLUMN_ID, direction: "asc" }))).toEqual(["b", "c", "a"]);
    expect(ids(sortOptions(options, { columnId: OPTION_PRICE_COLUMN_ID, direction: "desc" }))).toEqual(["a", "c", "b"]);
  });

  it("sorts numeric property values as numbers and text values naturally", () => {
    const options = [
      createOption("a", { Rim: "16", Size: "Size 10" }),
      createOption("b", { Rim: "9", Size: "Size 2" }),
      createOption("c", { Rim: "17", Size: "Size 1" }),
    ];

    expect(ids(sortOptions(options, { columnId: RIM, direction: "asc" }))).toEqual(["b", "a", "c"]);
    expect(ids(sortOptions(options, { columnId: getPropertyColumnId("Size"), direction: "asc" }))).toEqual([
      "c",
      "b",
      "a",
    ]);
  });

  it("sorts number and date properties by their value, not by the formatted text", () => {
    const WIDTH = getPropertyColumnId("Width");
    const DATE = getPropertyColumnId("Date");
    const options = [
      ["a", 950, "2026-12-01"],
      ["b", 1200, "2027-01-05"],
      ["c", 16, "2026-02-01"],
    ].map(([id, width, date]) =>
      createOptionWithValues(id as string, [
        ["Width", width, PropertyValueTypes.Number],
        ["Date", date, PropertyValueTypes.DateTime],
      ]),
    );

    expect(ids(sortOptions(options, { columnId: WIDTH, direction: "asc" }))).toEqual(["c", "a", "b"]);
    expect(ids(sortOptions(options, { columnId: DATE, direction: "asc" }))).toEqual(["c", "a", "b"]);
    expect(getOptionFilterGroups(options)[0].values.map(({ value }) => value)).toEqual(["16", "950", "1,200"]);
  });

  it("sorts by name ignoring case", () => {
    const options = [
      createOption("a", {}, { name: "beta" }),
      createOption("b", {}, { name: "Alpha" }),
      createOption("c", {}, { name: "Gamma" }),
    ];

    expect(ids(sortOptions(options, { columnId: "name", direction: "asc" }))).toEqual(["b", "a", "c"]);
  });

  it("puts options without the property last in both directions", () => {
    const options = [createOption("a"), createOption("b", { Rim: "17" }), createOption("c", { Rim: "16" })];

    expect(ids(sortOptions(options, { columnId: RIM, direction: "asc" }))).toEqual(["c", "b", "a"]);
    expect(ids(sortOptions(options, { columnId: RIM, direction: "desc" }))).toEqual(["b", "c", "a"]);
  });

  it("keeps the source order of equal values", () => {
    const options = [
      createOption("a", { Rim: "16" }),
      createOption("b", { Rim: "16" }),
      createOption("c", { Rim: "15" }),
    ];

    expect(ids(sortOptions(options, { columnId: RIM, direction: "asc" }))).toEqual(["c", "a", "b"]);
  });
});

describe("isOptionIncluded", () => {
  it("is true for a zero or missing sale price", () => {
    expect(isOptionIncluded(createOption("a", {}, { price: 0 }))).toBe(true);
    expect(isOptionIncluded({ quantity: 1 } as unknown as OptionType)).toBe(true);
    expect(isOptionIncluded(createOption("a", {}, { price: 0.5 }))).toBe(false);
  });
});

describe("option prices", () => {
  const set = {
    quantity: 3,
    salePrice: { amount: 10 },
    extendedPrice: { amount: 30 },
    listPrice: { amount: 12 },
  } as unknown as OptionType;
  const single = { quantity: 1, salePrice: { amount: 10 }, listPrice: { amount: 12 } } as unknown as OptionType;

  it("takes the total of a set as the price of the option", () => {
    expect(getOptionActualPrice(set)?.amount).toBe(30);
    expect(getOptionActualPrice(single)?.amount).toBe(10);
  });

  it("shows no list price for a set, because the backend gives it per piece", () => {
    expect(getOptionListPrice(set)).toBeUndefined();
    expect(getOptionListPrice(single)?.amount).toBe(12);
  });

  it("counts a free piece in a set as included only when the whole set is free", () => {
    expect(
      isOptionIncluded({
        quantity: 2,
        salePrice: { amount: 0 },
        extendedPrice: { amount: 5 },
      } as unknown as OptionType),
    ).toBe(false);
  });
});

describe("getOptionFilterValueLabel", () => {
  const translate = (key: string) => `t:${key}`;

  it("keeps the value of a property group as it is", () => {
    expect(getOptionFilterValueLabel(BRAND, "Acme", translate)).toBe("Acme");
  });

  it("translates the values of the price group", () => {
    expect(getOptionFilterValueLabel(OPTION_PRICE_COLUMN_ID, OPTION_PRICE_FILTER_VALUES.included, translate)).toContain(
      "option_price.included",
    );
    expect(getOptionFilterValueLabel(OPTION_PRICE_COLUMN_ID, OPTION_PRICE_FILTER_VALUES.extra, translate)).toContain(
      "options_list.extra_cost",
    );
  });
});
