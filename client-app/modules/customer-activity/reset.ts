import { createEventHook, createGlobalState } from "@vueuse/core";
import { STORAGE_KEYS } from "./constants";
import { removeStored } from "./storage";

const useResetHook = createGlobalState(() => createEventHook());

/** For what the page keeps of the visitor outside the browser's storage. */
export function onTrackingReset(forget: () => void): void {
  useResetHook().on(forget);
}

/**
 * For a visitor who refuses or withdraws a consent: removes everything the module keeps of them, in the browser and on
 * the page, and drops what has not been sent. Close the gate first, or the next event starts anew.
 */
export function resetTracking(): void {
  STORAGE_KEYS.forEach(removeStored);
  void useResetHook().trigger();
}
