import { createGlobalState } from "@vueuse/core";
import { computed, shallowRef, toValue } from "vue";
import type { MaybeRefOrGetter } from "vue";

/** Why a guard holds the order, or `undefined` while it gives no reason. */
export type CheckoutGuardReasonType = string | undefined;

export type CheckoutGuardType = {
  /** True when the order can be placed as far as this guard is concerned. */
  canPlaceOrder: MaybeRefOrGetter<boolean>;
  /**
   * Why the guard holds the order, in the shopper's language: shown next to Place order while `canPlaceOrder` is false,
   * so the shopper sees what to do without looking for the guard's block on the page.
   */
  reason?: MaybeRefOrGetter<CheckoutGuardReasonType>;
};

// App-wide: guards are registered by modules (e.g. a terms checkbox that must be accepted) and read by the Place order
// button and by order creation, so modules can block checkout without the core importing module internals.
const useCheckoutGuardsState = createGlobalState(() => {
  const guards = shallowRef(new Map<string, CheckoutGuardType>());

  function unregisterGuard(id: string): void {
    const next = new Map(guards.value);
    next.delete(id);
    guards.value = next;
  }

  function registerGuard(id: string, guard: CheckoutGuardType): () => void {
    guards.value = new Map(guards.value).set(id, guard);
    return () => unregisterGuard(id);
  }

  const canPlaceOrder = computed(() => [...guards.value.values()].every((guard) => toValue(guard.canPlaceOrder)));

  /** The reasons of the guards holding the order, once each. */
  const blockReasons = computed(() => [
    ...new Set(
      [...guards.value.values()]
        .filter((guard) => !toValue(guard.canPlaceOrder))
        .map((guard) => toValue(guard.reason))
        .filter((reason): reason is string => !!reason),
    ),
  ]);

  return {
    registerGuard,
    unregisterGuard,
    canPlaceOrder,
    blockReasons,
  };
});

export function useCheckoutGuards() {
  return useCheckoutGuardsState();
}
