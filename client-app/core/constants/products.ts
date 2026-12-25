/**
 * A list of product sorting options.
 * @type {Array<{id: string, name: string, shortName?: string, hiddenInTabs?: boolean}>}
 * @property {string} id - The filter id.
 * @property {string} name - The i18n key for the sorting option name.
 * @property {string} [shortName] - The i18n key for the shorter caption a sort tab shows instead of the name.
 * @property {boolean} [hiddenInTabs] - Not offered as a sort tab unless it is the applied sort.
 */
export const PRODUCT_SORTING_LIST = [
  { id: "", name: "shared.sorting.featured" },
  { id: "name-ascending", name: "shared.sorting.alphabetically_a_z", hiddenInTabs: true },
  { id: "name-descending", name: "shared.sorting.alphabetically_z_a", hiddenInTabs: true },
  {
    id: "price-ascending",
    name: "shared.sorting.price_low_to_high",
    shortName: "shared.sorting.short.price_low_to_high",
  },
  {
    id: "price-descending",
    name: "shared.sorting.price_high_to_low",
    shortName: "shared.sorting.short.price_high_to_low",
  },
  {
    id: "createddate-descending",
    name: "shared.sorting.date_new_to_old",
    shortName: "shared.sorting.short.date_new_to_old",
  },
  { id: "createddate-ascending", name: "shared.sorting.date_old_to_new", hiddenInTabs: true },
];
