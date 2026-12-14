import { PropertyType } from "@/core/api/graphql/types";
import { getPropertiesGroupedByName } from "@/core/utilities";
import { PRODUCT_VARIATIONS_LAYOUT_PROPERTY_NAME } from "../constants/product";
import type { ConfigurationSectionType, Property } from "@/core/api/graphql/types";
import type { DeepReadonly } from "vue";

type ConfigurationOptionType = NonNullable<NonNullable<ConfigurationSectionType["options"]>[number]>;

export type OptionType = DeepReadonly<ConfigurationOptionType>;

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

interface IOptionProperty {
  label: string;
  value: string;
}

export const OPTION_NAME_COLUMN_ID = "name";
export const OPTION_PRICE_COLUMN_ID = "price";
export const OPTION_PRICE_FILTER_VALUES = { included: "included", extra: "extra" } as const;

const PROPERTY_ID_PREFIX = "property:";
const MAX_OPTION_COLUMNS = 3;

export function getPropertyColumnId(propertyName: string): string {
  return `${PROPERTY_ID_PREFIX}${propertyName}`;
}

/** Visible product properties of an option by name, in the product's own order. */
export function getOptionProperties(option: OptionType): Map<string, IOptionProperty> {
  const properties = (option.product?.properties ?? []) as Property[];
  const result = new Map<string, IOptionProperty>();

  for (const [name, property] of Object.entries(getPropertiesGroupedByName(properties, PropertyType.Product))) {
    const value = String(property.value ?? "").trim();

    if (name !== PRODUCT_VARIATIONS_LAYOUT_PROPERTY_NAME && value) {
      result.set(name, { label: property.label || name, value });
    }
  }

  return result;
}

/** Value of a property column (see `getOptionColumns`) for one option. */
export function getOptionColumnValue(option: OptionType, columnId: string): string | undefined {
  return getOptionProperties(option).get(columnId.slice(PROPERTY_ID_PREFIX.length))?.value;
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
      ? "shared.catalog.product_details.product_configuration.options_list.included"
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
  const stats = new Map<string, { label: string; counts: Map<string, number>; presentCount: number }>();

  for (const option of options) {
    for (const [name, { label, value }] of getOptionProperties(option)) {
      const entry = stats.get(name) ?? { label, counts: new Map<string, number>(), presentCount: 0 };

      entry.counts.set(value, (entry.counts.get(value) ?? 0) + 1);
      entry.presentCount += 1;
      stats.set(name, entry);
    }
  }

  return stats;
}

function compareText(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

function toNumber(value: string): number | undefined {
  const parsed = value.trim() === "" ? Number.NaN : Number(value);

  return Number.isFinite(parsed) ? parsed : undefined;
}

function compareValues(a: string, b: string): number {
  const numberA = toNumber(a);
  const numberB = toNumber(b);

  return numberA !== undefined && numberB !== undefined ? numberA - numberB : compareText(a, b);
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

function getOptionFilterValue(option: OptionType, groupId: string): string | undefined {
  if (groupId === OPTION_PRICE_COLUMN_ID) {
    return isOptionIncluded(option) ? OPTION_PRICE_FILTER_VALUES.included : OPTION_PRICE_FILTER_VALUES.extra;
  }

  return getOptionColumnValue(option, groupId);
}

function matchesFilters(option: OptionType, filters: OptionFiltersType | undefined, skipGroupId?: string): boolean {
  return Object.entries(filters ?? {}).every(([groupId, selected]) => {
    if (groupId === skipGroupId || !selected.length) {
      return true;
    }

    const value = getOptionFilterValue(option, groupId);

    return value !== undefined && selected.includes(value);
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
    const candidates = searched.filter((option) => matchesFilters(option, context.filters, groupId));

    return values.map((value) => ({
      value,
      count: candidates.filter((option) => getOptionFilterValue(option, groupId) === value).length,
    }));
  }

  for (const [name, { label, counts }] of collectPropertyStats(options)) {
    if (counts.size > 1) {
      const id = getPropertyColumnId(name);

      groups.push({ id, title: label, values: buildValues(id, [...counts.keys()].sort(compareValues)) });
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

function getSortValue(option: OptionType, columnId: string): string | number | undefined {
  if (columnId === OPTION_NAME_COLUMN_ID) {
    return getOptionName(option);
  }

  if (columnId === OPTION_PRICE_COLUMN_ID) {
    return getOptionPriceAmount(option);
  }

  return getOptionColumnValue(option, columnId);
}

/** Sorts a copy of `options`; numbers compare as numbers, text naturally, and options without a value go last either way. */
export function sortOptions(options: OptionsType, { columnId, direction }: ISortOptionsParams): OptionType[] {
  const sign = direction === "desc" ? -1 : 1;
  const keyed = options.map((option) => ({ option, value: getSortValue(option, columnId) }));

  keyed.sort((a, b) => {
    if (a.value === undefined || b.value === undefined) {
      return Number(a.value === undefined) - Number(b.value === undefined);
    }

    const result =
      typeof a.value === "number" && typeof b.value === "number"
        ? a.value - b.value
        : compareValues(String(a.value), String(b.value));

    return result * sign;
  });

  return keyed.map(({ option }) => option);
}
