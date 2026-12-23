import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { DEFAULT_SESSION_TIMEOUT_MINUTES, MODULE_ID, SESSION_TIMEOUT_KEY } from "./constants";

const MINUTE_MS = 60_000;

/** `Infinity` for a store that sets 0 or less: its sessions last as long as the tab. */
export function getSessionTimeoutMs(): number {
  const value = useModuleSettings(MODULE_ID).getSettingValue(SESSION_TIMEOUT_KEY);
  const minutes = typeof value === "number" ? value : DEFAULT_SESSION_TIMEOUT_MINUTES;

  return minutes > 0 ? minutes * MINUTE_MS : Infinity;
}
