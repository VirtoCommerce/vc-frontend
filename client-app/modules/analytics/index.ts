import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { IS_DEVELOPMENT } from "@/core/constants";
import { Logger } from "@/core/utilities/logger";
import { ignoreChunkLoadFailure } from "@/core/utilities/optional-chunk";
import { DEBUG_PREFIX, ENABLED_KEY, MODULE_ID } from "./constants";
import type { InitOptionsType } from "./types";
import type { Router } from "vue-router";

const canUseDOM = !!(typeof window !== "undefined" && window.document?.createElement);

export function init(router: Router, options: InitOptionsType = {}): void {
  const { isEnabled } = useModuleSettings(MODULE_ID);

  if (!canUseDOM || IS_DEVELOPMENT || !isEnabled(ENABLED_KEY)) {
    return;
  }

  void start(router, options);
}

async function start(router: Router, options: InitOptionsType): Promise<void> {
  try {
    const { startTracker } = await import("./tracker");
    startTracker(router, options);
  } catch (e) {
    ignoreChunkLoadFailure(e);
    Logger.error(DEBUG_PREFIX, "tracker not started", e);
  }
}
