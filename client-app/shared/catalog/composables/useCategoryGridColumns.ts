import { inject, provide, ref } from "vue";
import type { InjectionKey, Ref } from "vue";

/**
 * How many columns the category listing's grid has, as its styles lay it out for the listing's width. The listing
 * reads it from the rendered grid; the category page reads it to ask for pages of whole rows.
 *
 * provide/inject rather than an event: the page owns the page size and the listing owns the grid, and the count is
 * not something the page renders.
 */
const CATEGORY_GRID_COLUMNS = Symbol("categoryGridColumns") as InjectionKey<Ref<number>>;

export function provideCategoryGridColumns(): Ref<number> {
  const columns = ref(1);

  provide(CATEGORY_GRID_COLUMNS, columns);

  return columns;
}

/** `undefined` for a listing outside a category page: it then only lays its grid out. */
export function useCategoryGridColumns(): Ref<number> | undefined {
  return inject(CATEGORY_GRID_COLUMNS, undefined);
}

/** The page size rounded up to whole rows: 16 cards in 3 columns are 18. */
export function getRowAlignedPageSize(pageSize: number, columns: number): number {
  const rowLength = Math.max(1, Math.floor(columns) || 1);

  return Math.ceil(pageSize / rowLength) * rowLength;
}
