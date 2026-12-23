import { PropertyType, PropertyValueTypes } from "@/core/api/graphql/types";
import { getPropertyValue, getVariationPropertiesGroupedByName } from "@/core/utilities";
import { PRODUCT_VARIATIONS_LAYOUT_PROPERTY_NAME } from "../constants/product";
import type { ConfigurationSectionType, Property } from "@/core/api/graphql/types";
import type { DeepReadonly } from "vue";

type ConfigurationOptionType = NonNullable<NonNullable<ConfigurationSectionType["options"]>[number]>;

export type OptionType = DeepReadonly<ConfigurationOptionType>;

/** An option that offers a product (a product section may also hold text options). */
export type ProductOptionType = OptionType & { product: NonNullable<OptionType["product"]> };

export type OptionsType = readonly OptionType[];

/** Selected values per filter group id. Values inside a group are OR-ed, groups are AND-ed. */
export type OptionFiltersType = Record<string, readonly string[]>;

export type OptionSortDirectionType = "asc" | "desc";

export interface IOptionColumn {
  id: string;
  title: string;
}

export interface IOptionFilterValue {
  value: string;
  count: number;
}

export interface IOptionFilterGroup {
  id: string;
  /** The property label; `undefined` for the price group, whose title the caller translates. */
  title?: string;
  values: IOptionFilterValue[];
}

export interface IOptionsFilterContext {
  search?: string;
  filters?: OptionFiltersType;
}

export interface IFilterOptionsParams extends IOptionsFilterContext {
  /** Kept in the result even when the search or filters would hide it. */
  selectedProductId?: string;
}

export interface ISortOptionsParams {
  columnId: string;
  direction: OptionSortDirectionType;
}

type SortValueType = string | number;

interface IOptionPropertyValue {
  text: string;
  sortValue: SortValueType;
}

interface IOptionProperty {
  label: string;
  value: string;
  values: readonly IOptionPropertyValue[];
}

export const OPTION_NAME_COLUMN_ID = "name";
export const OPTION_PRICE_COLUMN_ID = "price";
export const OPTION_PRICE_FILTER_VALUES = { included: "included", extra: "extra" } as const;

const PROPERTY_ID_PREFIX = "property:";
const MAX_OPTION_COLUMNS = 3;

/** The options of a section that offer a product, the ones a product section lists. */
export function getProductOptions(
  section: DeepReadonly<Pick<ConfigurationSectionType, "options">>,
): ProductOptionType[] {
  return (section.options ?? []).filter((option): option is ProductOptionType => !!option?.product);
}

export function getPropertyColumnId(propertyName: string): string {
  return `${PROPERTY_ID_PREFIX}${propertyName}`;
}

function getPropertySortValue(property: Property, text: string): SortValueType {
  switch (property.propertyValueType) {
    case PropertyValueTypes.Integer:
    case PropertyValueTypes.Number:
      return Number(property.value);

    case PropertyValueTypes.DateTime:
      return new Date(property.value as string).getTime();

    default:
      return text;
  }
}

// Options are replaced on refetch, never changed in place, and a language switch reloads the page,
// so the formatted values cannot go stale.
const optionPropertiesCache = new WeakMap<OptionType, ReadonlyMap<string, Readonly<IOptionProperty>>>();

/** Visible product properties of an option by name, in the product's own order. */
export function getOptionProperties(option: OptionType): ReadonlyMap<string, Readonly<IOptionProperty>> {
  const cached = optionPropertiesCache.get(option);

  if (cached) {
    return cached;
  }

  const properties = ((option.product?.properties ?? []) as Property[]).filter((property) => !property.hidden);
  const result = new Map<string, IOptionProperty>();

  for (const [name, group] of getVariationPropertiesGroupedByName(properties, PropertyType.Product)) {
    const values = group.flatMap((property) => {
      const text = String(getPropertyValue(property) ?? "").trim();

      return text ? [{ text, sortValue: getPropertySortValue(property, text) }] : [];
    });

    if (name !== PRODUCT_VARIATIONS_LAYOUT_PROPERTY_NAME && values.length) {
      result.set(name, {
        label: group[0].label || name,
        value: values.map(({ text }) => text).join(", "),
        values,
      });
    }
  }

  optionPropertiesCache.set(option, result);

  return result;
}

function getOptionProperty(option: OptionType, columnId: string): IOptionProperty | undefined {
  return getOptionProperties(option).get(columnId.slice(PROPERTY_ID_PREFIX.length));
}

/** Value of a property column (see `getOptionColumns`) for one option. */
export function getOptionColumnValue(option: OptionType, columnId: string): string | undefined {
  return getOptionProperty(option, columnId)?.value;
}

export function getOptionQuantity(option: OptionType): number {
  return option.quantity ?? 1;
}

/** What the option adds to the configuration: the total of a set of several pieces. */
export function getOptionActualPrice(option: OptionType) {
  return option.extendedPrice ?? option.salePrice ?? undefined;
}

// The backend gives the list price of one piece only, so a set shows no struck-through price.
export function getOptionListPrice(option: OptionType) {
  return getOptionQuantity(option) > 1 ? undefined : (option.listPrice ?? undefined);
}

export function getOptionPriceAmount(option: OptionType): number {
  return getOptionActualPrice(option)?.amount ?? 0;
}

export function getOptionFilterValueLabel(groupId: string, value: string, translate: (key: string) => string): string {
  if (groupId !== OPTION_PRICE_COLUMN_ID) {
    return value;
  }

  return translate(
    value === OPTION_PRICE_FILTER_VALUES.included
      ? "shared.catalog.product_details.product_configuration.option_price.included"
      : "shared.catalog.product_details.product_configuration.options_list.extra_cost",
  );
}

export function isOptionIncluded(option: OptionType): boolean {
  return getOptionPriceAmount(option) <= 0;
}

function getOptionName(option: OptionType): string {
  return option.product?.name ?? option.text ?? "";
}

function collectPropertyStats(options: OptionsType) {
  const stats = new Map<
    string,
    { label: string; counts: Map<string, number>; values: Map<string, SortValueType>; presentCount: number }
  >();

  for (const option of options) {
    for (const [name, { label, value, values }] of getOptionProperties(option)) {
      const entry = stats.get(name) ?? {
        label,
        counts: new Map<string, number>(),
        values: new Map<string, SortValueType>(),
        presentCount: 0,
      };

      entry.counts.set(value, (entry.counts.get(value) ?? 0) + 1);
      values.forEach(({ text, sortValue }) => entry.values.set(text, sortValue));
      entry.presentCount += 1;
      stats.set(name, entry);
    }
  }

  return stats;
}

function compareText(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

function toNumber(value: SortValueType): number | undefined {
  const parsed = typeof value === "string" && value.trim() === "" ? Number.NaN : Number(value);

  return Number.isFinite(parsed) ? parsed : undefined;
}

function compareValues(a: SortValueType, b: SortValueType): number {
  const numberA = toNumber(a);
  const numberB = toNumber(b);

  return numberA !== undefined && numberB !== undefined ? numberA - numberB : compareText(String(a), String(b));
}

/** Properties whose value differs between options (a property missing on some options counts as a difference). */
export function getOptionColumns(options: OptionsType, limit = MAX_OPTION_COLUMNS): IOptionColumn[] {
  const columns: IOptionColumn[] = [];

  for (const [name, { label, counts, presentCount }] of collectPropertyStats(options)) {
    if (counts.size > 1 || presentCount < options.length) {
      columns.push({ id: getPropertyColumnId(name), title: label });
    }
  }

  return columns.slice(0, limit);
}

function matchesSearch(option: OptionType, search: string | undefined): boolean {
  const words = (search ?? "").toLowerCase().split(/\s+/).filter(Boolean);

  if (!words.length) {
    return true;
  }

  const haystack = [getOptionName(option), ...[...getOptionProperties(option).values()].map(({ value }) => value)]
    .join(" ")
    .toLowerCase();

  return words.every((word) => haystack.includes(word));
}

function getOptionFilterValues(option: OptionType, groupId: string): string[] {
  if (groupId === OPTION_PRICE_COLUMN_ID) {
    return [isOptionIncluded(option) ? OPTION_PRICE_FILTER_VALUES.included : OPTION_PRICE_FILTER_VALUES.extra];
  }

  return getOptionProperty(option, groupId)?.values.map(({ text }) => text) ?? [];
}

function matchesFilters(option: OptionType, filters: OptionFiltersType | undefined, skipGroupId?: string): boolean {
  return Object.entries(filters ?? {}).every(([groupId, selected]) => {
    if (groupId === skipGroupId || !selected.length) {
      return true;
    }

    return getOptionFilterValues(option, groupId).some((value) => selected.includes(value));
  });
}

/**
 * Filter groups over all `options`: the properties that take several values, plus the price group when
 * both included and extra-cost options exist. Counts reflect the `context`: each group counts against the
 * search and the filters of the other groups, so a count says how many options a checkbox would show.
 */
export function getOptionFilterGroups(options: OptionsType, context: IOptionsFilterContext = {}): IOptionFilterGroup[] {
  const searched = options.filter((option) => matchesSearch(option, context.search));
  const groups: IOptionFilterGroup[] = [];

  function buildValues(groupId: string, values: string[]): IOptionFilterValue[] {
    const counts = new Map<string, number>();

    for (const option of searched) {
      if (matchesFilters(option, context.filters, groupId)) {
        for (const value of new Set(getOptionFilterValues(option, groupId))) {
          counts.set(value, (counts.get(value) ?? 0) + 1);
        }
      }
    }

    return values.map((value) => ({ value, count: counts.get(value) ?? 0 }));
  }

  for (const [name, { label, counts, values }] of collectPropertyStats(options)) {
    if (counts.size > 1) {
      const id = getPropertyColumnId(name);
      const sortedValues = [...values].sort(([, a], [, b]) => compareValues(a, b)).map(([text]) => text);

      groups.push({ id, title: label, values: buildValues(id, sortedValues) });
    }
  }

  const includedCount = options.filter(isOptionIncluded).length;

  if (includedCount > 0 && includedCount < options.length) {
    groups.push({
      id: OPTION_PRICE_COLUMN_ID,
      values: buildValues(OPTION_PRICE_COLUMN_ID, Object.values(OPTION_PRICE_FILTER_VALUES)),
    });
  }

  return groups;
}

/** Keeps the options that match the search (all words, name or property values) and every filter group. */
export function filterOptions(options: OptionsType, params: IFilterOptionsParams = {}): OptionType[] {
  return options.filter(
    (option) =>
      option.product?.id === params.selectedProductId ||
      (matchesSearch(option, params.search) && matchesFilters(option, params.filters)),
  );
}

function getOptionSortValue(option: OptionType, columnId: string): SortValueType | undefined {
  if (columnId === OPTION_NAME_COLUMN_ID) {
    return getOptionName(option);
  }

  if (columnId === OPTION_PRICE_COLUMN_ID) {
    return getOptionPriceAmount(option);
  }

  return getOptionProperty(option, columnId)?.values[0]?.sortValue;
}

/** Sorts a copy of `options`; numbers compare as numbers, text naturally, and options without a value go last either way. */
export function sortOptions(options: OptionsType, { columnId, direction }: ISortOptionsParams): OptionType[] {
  const sign = direction === "desc" ? -1 : 1;
  const keyed = options.map((option) => ({ option, value: getOptionSortValue(option, columnId) }));

  keyed.sort((a, b) => {
    if (a.value === undefined || b.value === undefined) {
      return Number(a.value === undefined) - Number(b.value === undefined);
    }

    return compareValues(a.value, b.value) * sign;
  });

  return keyed.map(({ option }) => option);
}
