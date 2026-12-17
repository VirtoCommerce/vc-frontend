import { useLocalStorage } from "@vueuse/core";
import { computed } from "vue";
import { XApiPermissions } from "@/core/enums";
import { useUser } from "./useUser";
import type { OrderScopeType } from "../types";

/**
 * Whose orders the orders page shows: the user's own ("private") or the whole organization's.
 * Remembered per user; every caller reads and changes the same value, so the account menu and the page stay in step.
 */
export function useOrderScope() {
  const { user, checkPermissions } = useUser();

  const canViewOrganizationOrders = computed(() => checkPermissions(XApiPermissions.CanViewOrganizationOrders));

  const storedScope = useLocalStorage<OrderScopeType>(`order-scope-${user.value.id}`, "private");

  const orderScope = computed<OrderScopeType>(() => (canViewOrganizationOrders.value ? storedScope.value : "private"));

  function setOrderScope(scope: OrderScopeType): void {
    storedScope.value = scope;
  }

  return {
    orderScope,
    canViewOrganizationOrders,
    setOrderScope,
  };
}
