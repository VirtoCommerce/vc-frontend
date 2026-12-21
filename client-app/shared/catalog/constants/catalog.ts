export const CATALOG_PAGINATION_MODES = {
  loadMore: "load_more",
  infiniteScroll: "infinite_scroll",
} as const;

export enum CatalogControl {
  InStock = "inStock",
  PurchasedBefore = "purchasedBefore",
  Branches = "branches",
}

/** The name the store sends the price facet under, whatever its case. */
export const PRICE_FACET_NAME = "price";
