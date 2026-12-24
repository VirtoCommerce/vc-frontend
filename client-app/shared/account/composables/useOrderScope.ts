import { useLocalStorage } from "@vueuse/core";
import { computed } from "vue";
import { XApiPermissions } from "@/core/enums";
import { useUser } from "./useUser";
import type { OrderScopeType } from "../types";

/**
 * The "All orders" / "My orders" choice, kept per user: the orders and the items views share it.
 * Without the permission to view the organization's orders, the buyer's own orders are shown whatever was stored.
 */
export function useOrderScope() {
  const { user, checkPermissions } = useUser();

  const canViewOrganizationOrders = computed(() => checkPermissions(XApiPermissions.CanViewOrganizationOrders));
  // Saved at once: the mobile menu closes on the choice, and a later write would be dropped with it.
  const storedScope = useLocalStorage<OrderScopeType>(`order-scope-${user.value.id}`, "private", { flush: "sync" });

  const orderScope = computed<OrderScopeType>(() => (canViewOrganizationOrders.value ? storedScope.value : "private"));

  function setOrderScope(scope: OrderScopeType): void {
    storedScope.value = scope;
  }

  return { orderScope, canViewOrganizationOrders, setOrderScope };
}
