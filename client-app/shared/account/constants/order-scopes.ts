import type { OrderScopeType } from "../types";

/** The "All orders" / "My orders" choices, in the order the account menus list them. */
export const ORDER_SCOPES: readonly { value: OrderScopeType; label: string }[] = [
  { value: "organization", label: "common.buttons.all_orders" },
  { value: "private", label: "common.buttons.my_orders" },
];
