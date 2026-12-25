import { v4 as uuidv4 } from "uuid";
import { ANONYMOUS_ID_PREFIX, ANONYMOUS_ID_STORAGE_KEY } from "./constants";
import { readStored, removeStored, writeStored } from "./storage";

export function createAnonymousId() {
  let idWithoutStorage: string | undefined;

  /**
   * Makes the id when there is none, so ask only for an event that is collected: until then nothing is stored about the
   * visitor. Read from storage every time, since another tab may have reset it.
   */
  function get(): string {
    const stored = readStored(ANONYMOUS_ID_STORAGE_KEY);

    if (stored) {
      return stored;
    }

    const id = idWithoutStorage ?? `${ANONYMOUS_ID_PREFIX}${uuidv4()}`;
    idWithoutStorage = writeStored(ANONYMOUS_ID_STORAGE_KEY, id) ? undefined : id;

    return id;
  }

  function reset(): void {
    idWithoutStorage = undefined;
    removeStored(ANONYMOUS_ID_STORAGE_KEY);
  }

  return { get, reset };
}
