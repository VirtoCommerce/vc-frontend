import type { OrderScopeType } from "../types";
import type { OrderLineItemType } from "@/core/api/graphql/types";

/** All orders name the buyer, My orders name the PO instead. */
export function isBuyerShownInOrders(scope: OrderScopeType): boolean {
  return scope === "organization";
}

export function sumUnits(items: Pick<OrderLineItemType, "quantity">[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}
