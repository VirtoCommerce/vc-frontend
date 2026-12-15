declare global {
  type VcEmptyViewVariantType = "empty" | "search" | "error";

  /** `auto` takes sm, md or lg from the width its parent gives it; `xl` is for a page of its own. */
  type VcEmptyViewSizeType = "auto" | "sm" | "md" | "lg" | "xl";

  type VcEmptyViewColorType = VcMainColorType;

  /**
   * The bundled drawings an `icon` can name; `variant` owns the search and error ones. A search with no results is
   * `variant="search"`, not `icon="nothing-found"`.
   */
  type VcEmptyViewDrawingType =
    | "access-denied"
    | "account-blocked"
    | "addresses"
    | "back-in-stock"
    | "cart"
    | "catalog"
    | "compare"
    | "coupons"
    | "customers"
    | "dashboard-hidden"
    | "documents"
    | "lists"
    | "members"
    | "missions"
    | "not-found"
    | "nothing-found"
    | "notifications"
    | "order-completed"
    | "orders"
    | "payment-methods"
    | "points"
    | "purchase-requests"
    | "quotes"
    | "registration-completed"
    | "returns"
    | "sales-reps"
    | "saved-for-later"
    | "subscriptions"
    | "tasks";
}

export {};
