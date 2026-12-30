import { createSharedComposable } from "@vueuse/core";
import { computed, readonly, ref } from "vue";
import { getSavedPaymentMethods, removeSavedPaymentMethod, setDefaultSavedPaymentMethod } from "@/core/api/graphql";
import { Logger } from "@/core/utilities";
import type { SavedPaymentMethodFieldsFragment } from "@/core/api/graphql/types";

interface IFetchOptions {
  /** For a caller that shows `failed` itself (the account's payment methods page), so a failed load is not also toasted. */
  suppressErrorNotifications?: boolean;
}

/** The signed-in customer's saved cards (x-cart), shared by the card forms and the account's payment methods page. */
function _useSavedPaymentMethods() {
  const methods = ref<SavedPaymentMethodFieldsFragment[]>([]);
  const loading = ref(false);
  const loaded = ref(false);
  /** The last load failed: the cards on hand may be stale or missing, so a page shows an error with a retry. */
  const failed = ref(false);

  /** Cards that can pay: active and not expired. */
  const activeMethods = computed(() => methods.value.filter((x) => x.status === "Active" && !x.isExpired));
  const defaultMethod = computed(() => activeMethods.value.find((x) => x.isDefault) ?? activeMethods.value[0]);

  /** The card forms at checkout show no load error, so they keep the global toast. */
  async function fetch(options: IFetchOptions = {}): Promise<void> {
    loading.value = true;
    failed.value = false;
    try {
      methods.value = (await getSavedPaymentMethods(options)) ?? [];
      loaded.value = true;
    } catch (e) {
      failed.value = true;
      Logger.error(`${_useSavedPaymentMethods.name}.${fetch.name}`, e);
    } finally {
      loading.value = false;
    }
  }

  /** Active cards of one payment method: a card can only pay through the payment method that saved it. */
  function methodsFor(paymentMethodCode: string): SavedPaymentMethodFieldsFragment[] {
    return activeMethods.value.filter((x) => x.paymentMethodCode === paymentMethodCode);
  }

  /** `options` are for the reload that follows; a failed removal is thrown. */
  async function remove(id: string, options?: IFetchOptions): Promise<void> {
    await removeSavedPaymentMethod({ id });
    await fetch(options);
  }

  /** `options` are for the reload that follows; a failed change is thrown. */
  async function setDefault(id: string, options?: IFetchOptions): Promise<void> {
    await setDefaultSavedPaymentMethod({ id });
    await fetch(options);
  }

  return {
    methods: readonly(methods),
    activeMethods,
    defaultMethod,
    loading: readonly(loading),
    loaded: readonly(loaded),
    failed: readonly(failed),
    fetch,
    methodsFor,
    remove,
    setDefault,
  };
}

const useSavedPaymentMethodsShared = createSharedComposable(_useSavedPaymentMethods);

export function useSavedPaymentMethods() {
  return useSavedPaymentMethodsShared();
}
