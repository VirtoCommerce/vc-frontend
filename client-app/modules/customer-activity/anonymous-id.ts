import { v4 as uuidv4 } from "uuid";
import { Logger } from "@/core/utilities/logger";
import { ANONYMOUS_ID_PREFIX, ANONYMOUS_ID_STORAGE_KEY, DEBUG_PREFIX } from "./constants";

let idWithoutStorage: string | undefined;

/**
 * Made when first asked for, so ask only for an event that is collected: until then nothing is stored about the visitor.
 * Read from storage every time, since another tab may have reset it.
 */
export function getAnonymousId(): string {
  try {
    const stored = localStorage.getItem(ANONYMOUS_ID_STORAGE_KEY);

    if (stored) {
      return stored;
    }

    const id = getIdWithoutStorage();
    // nosemgrep: vc-token-in-web-storage -- a random id of a signed-out visitor, no credential
    localStorage.setItem(ANONYMOUS_ID_STORAGE_KEY, id);
    idWithoutStorage = undefined;

    return id;
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "anonymous id kept in memory only", e);
    return getIdWithoutStorage();
  }
}

export function resetAnonymousId(): void {
  idWithoutStorage = undefined;

  try {
    localStorage.removeItem(ANONYMOUS_ID_STORAGE_KEY);
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, "anonymous id not removed", e);
  }
}

function getIdWithoutStorage(): string {
  idWithoutStorage ??= `${ANONYMOUS_ID_PREFIX}${uuidv4()}`;

  return idWithoutStorage;
}
