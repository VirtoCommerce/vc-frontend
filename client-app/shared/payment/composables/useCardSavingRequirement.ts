import { createGlobalState } from "@vueuse/core";
import { readonly, ref } from "vue";

const STORAGE_KEY = "vc-card-saving-requirement";
const MAX_AGE_MS = 2 * 60 * 60 * 1000;

export interface ICardSavingRequirement {
  /** The consent record that covers saving the card, e.g. accepted auto-renewal terms. */
  consentId?: string;
  /** The cart the consent was given for. */
  cartId?: string;
  requiredAt: number;
}

/** What a payment form is paying. An order is not covered: the server says whether its card must be saved. */
export interface ICardSavingTarget {
  cart?: { id?: string } | null;
}

function load(): ICardSavingRequirement | undefined {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return undefined;
    }

    const value = JSON.parse(raw) as ICardSavingRequirement;
    return Date.now() - value.requiredAt < MAX_AGE_MS ? value : undefined;
  } catch {
    return undefined;
  }
}

function save(value: ICardSavingRequirement): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Storage can be unavailable (private mode); the card form then lets the customer choose.
  }
}

/**
 * The requirement, when it was given for the cart the form pays. A cart keeps its id after an order is placed, so the
 * cart's id can't tell which of its orders the consent was for.
 */
function readCardSaving(target: ICardSavingTarget): ICardSavingRequirement | undefined {
  const requirement = load();
  return target.cart?.id && requirement?.cartId === target.cart.id ? requirement : undefined;
}

const useCardSavingRequirementState = createGlobalState(() => {
  /** Increased on every require() and clear(), so a mounted card form can read the requirement again. */
  const revision = ref(0);

  function requireCardSaving(consentId: string | undefined, cartId: string): void {
    save({ consentId, cartId, requiredAt: Date.now() });
    revision.value++;
  }

  function clearCardSaving(): void {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // See save().
    }
    revision.value++;
  }

  return { require: requireCardSaving, read: readCardSaving, clear: clearCardSaving, revision: readonly(revision) };
});

/**
 * Lets a module require that the card of a checkout is saved, e.g. because a subscription will charge it later. The
 * card forms of that checkout then save the card without asking and send the consent with the payment. Kept for the
 * browser tab session, two hours at most. The payment page of an order asks the server instead.
 *
 * `revision` changes whenever the requirement is set or cleared: a form shown before the consent was given (e.g. on
 * single-page checkout, where the terms are accepted below the card form) watches it and reads the requirement again.
 */
export function useCardSavingRequirement() {
  return useCardSavingRequirementState();
}
