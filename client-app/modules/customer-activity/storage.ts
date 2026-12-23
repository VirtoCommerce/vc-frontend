import { Logger } from "@/core/utilities/logger";
import { DEBUG_PREFIX } from "./constants";

/** Nothing is found in a storage that is blocked. */
export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, `"${key}" not read`, e);
    return null;
  }
}

/** @returns whether it is stored, which it is not in a storage that is blocked or full */
export function writeStored(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, `"${key}" not stored`, e);
    return false;
  }
}

export function removeStored(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch (e) {
    Logger.debug(DEBUG_PREFIX, `"${key}" not removed`, e);
  }
}
