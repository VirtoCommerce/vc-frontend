import type { OrderScopeType } from "../types";

/** All orders name the buyer, My orders name the PO instead. */
export function isBuyerShownInOrders(scope: OrderScopeType): boolean {
  return scope === "organization";
}
