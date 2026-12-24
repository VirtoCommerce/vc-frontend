import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { IS_DEVELOPMENT } from "@/core/constants";
import { Logger } from "@/core/utilities/logger";
import { ignoreChunkLoadFailure } from "@/core/utilities/optional-chunk";
import { DEBUG_PREFIX, ENABLED_KEY, MODULE_ID } from "./constants";
import { recordEarlyActions } from "./early-actions";
import type { InitOptionsType } from "./types";
import type { Router } from "vue-router";

export { resetTracking } from "./reset";

const canUseDOM = !!(typeof window !== "undefined" && window.document?.createElement);

export function init(router: Router, options: InitOptionsType = {}): void {
  const { isEnabled } = useModuleSettings(MODULE_ID);

  if (!canUseDOM || !isEnabled(ENABLED_KEY)) {
    return;
  }

  // Nothing is collected in development, but the options are checked: production logs nowhere their author sees.
  if (IS_DEVELOPMENT) {
    void checkOptions(options);
    return;
  }

  void start(router, options);
}

async function checkOptions({ extraEvents }: InitOptionsType): Promise<void> {
  try {
    const { acceptExtraEvents } = await import("./collection");
    acceptExtraEvents(extraEvents);
  } catch (e) {
    ignoreChunkLoadFailure(e);
    Logger.error(DEBUG_PREFIX, "options not checked", e);
  }
}

async function start(router: Router, options: InitOptionsType): Promise<void> {
  // Read before the first navigation: a guard may redirect it, as a store closed to guests does with every page.
  const landingLocation = router.options.history.location;
  const takeOver = recordEarlyActions(router, options.gates);

  try {
    // After the first navigation: by then every module and plugin has added its routes.
    const [{ startTracker }] = await Promise.all([import("./tracker"), router.isReady()]);
    startTracker(router, landingLocation, takeOver, options);
  } catch (e) {
    takeOver({});
    ignoreChunkLoadFailure(e);
    Logger.error(DEBUG_PREFIX, "tracker not started", e);
  }
}
