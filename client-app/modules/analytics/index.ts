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
  // Read before the first navigation: a guard may redirect it, as a store closed to guests does with every page.
  const landingLocation = router.options.history.location;

  try {
    // After the first navigation: by then every module and plugin has added its routes.
    const [{ startTracker }] = await Promise.all([import("./tracker"), router.isReady()]);
    startTracker(router, landingLocation, options);
  } catch (e) {
    ignoreChunkLoadFailure(e);
    Logger.error(DEBUG_PREFIX, "tracker not started", e);
  }
}
