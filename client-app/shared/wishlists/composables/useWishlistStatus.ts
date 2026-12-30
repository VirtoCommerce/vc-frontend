import { computed, ref, shallowRef, toRaw, toValue, watch } from "vue";
import type { Product } from "@/core/api/graphql/types";
import type { MaybeRefOrGetter, Ref } from "vue";

interface IStatusEntry {
  status: Ref<boolean>;
  /** The product's own value the status last followed. */
  source: boolean;
}

const entries = new WeakMap<Product, IStatusEntry>();

/** The product's entry. The status takes the product's own value the first time and each time that value changes. */
function getSyncedEntry(product: Product): IStatusEntry {
  const key = toRaw(product);
  // Only a configuration of a configurable product is in a list, so the product itself starts as "not in a list".
  const source = !product.isConfigurable && product.inWishlist;
  const entry = entries.get(key);

  if (!entry) {
    const newEntry = { status: ref(source), source };
    entries.set(key, newEntry);
    return newEntry;
  }

  if (entry.source !== source) {
    entry.source = source;
    entry.status.value = source;
  }

  return entry;
}

/**
 * Whether the product is in a list of the user. Everything that shows the same product object shares one status, and it
 * outlives them: call `setInWishlist` after a change and the others show it too, now or when they are mounted again.
 */
export function useWishlistStatus(product: MaybeRefOrGetter<Product>) {
  const entry = shallowRef(getSyncedEntry(toValue(product)));

  watch(
    () => {
      const value = toValue(product);
      return [value, value.inWishlist] as const;
    },
    ([value]) => {
      entry.value = getSyncedEntry(value);
    },
  );

  const isInWishlist = computed(() => entry.value.status.value);

  function setInWishlist(value: boolean): void {
    entry.value.status.value = value;
  }

  return { isInWishlist, setInWishlist };
}
