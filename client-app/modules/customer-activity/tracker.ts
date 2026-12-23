import { useEventListener } from "@vueuse/core";
import { watch } from "vue";
import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { Logger } from "@/core/utilities/logger";
import { useUser } from "@/shared/account/composables/useUser";
import { resetAnonymousId } from "./anonymous-id";
import { acceptExtraEvents, addExtraEvents } from "./collection";
import { useActivityQueue } from "./composables/useActivityQueue";
import { COLLECT_ANONYMOUS_KEY, COLLECTED_EVENTS, DEBUG_PREFIX, MODULE_ID, SESSION_START_EVENT } from "./constants";
import { createAnalyticsEvents } from "./events";
import { createCollectionGate } from "./gates";
import { getCustomerIdentity, getIdentityKey } from "./identity";
import { readMoment } from "./moment";
import { trackPageViews } from "./page-views";
import { arrive, changeVisitor, continueSession } from "./session";
import { getSessionTimeoutMs } from "./session-timeout";
import type { EarlyActionType, TakeOverType } from "./early-actions";
import type { CaptureType, InitOptionsType, MomentType } from "./types";
import type { TrackerEventsType } from "@/core/types/analytics";
import type { Router } from "vue-router";

export function startTracker(
  router: Router,
  landingLocation: string,
  takeOver: TakeOverType,
  { extraEvents, gates }: InitOptionsType = {},
): void {
  const { isEnabled } = useModuleSettings(MODULE_ID);
  const acceptedEvents = acceptExtraEvents(extraEvents);
  const isCollecting = createCollectionGate(gates);
  const { capture, reserve, flush } = useActivityQueue({
    collectedEvents: new Set([...COLLECTED_EVENTS, ...Object.keys(acceptedEvents)]),
    isCollecting,
    readMoment: () => readMoment(router.currentRoute.value),
    getSession: (moment) => continueSession(moment, getSessionTimeoutMs()),
  });
  const { sendPageView, sendPendingPageView } = trackPageViews(router, reserve);

  function createBusEvents(moment?: MomentType): TrackerEventsType {
    const captureThen: CaptureType = (eventName, properties) => capture(eventName, properties, moment);

    return addExtraEvents(createAnalyticsEvents(captureThen), acceptedEvents, captureThen);
  }

  function replay(action: EarlyActionType): void {
    if ("viewed" in action) {
      sendPageView(action.viewed, action.moment);
      return;
    }

    const events = createBusEvents(action.moment) as Record<string, ((...args: unknown[]) => void) | undefined>;

    try {
      events[action.busEvent]?.(...action.args);
    } catch (e) {
      Logger.error(DEBUG_PREFIX, `early "${action.busEvent}" not recorded`, e);
    }
  }

  arrive(readMoment(router.resolve(landingLocation)));

  const earlyActions = takeOver(createBusEvents());

  // Watched, not read once: a sign-in in another tab replaces the user in place, without a reload.
  watch(
    () => getIdentityKey(getCustomerIdentity(useUser())),
    (_identityKey, previousIdentityKey) => {
      const identity = getCustomerIdentity(useUser());
      const isPageLoad = previousIdentityKey === undefined;

      // While someone is signed in, so the guest after them, by a sign-out or an expired sign-in, gets a new one.
      if (identity || !isEnabled(COLLECT_ANONYMOUS_KEY)) {
        resetAnonymousId();
      }

      if (!isPageLoad) {
        changeVisitor(previousIdentityKey, identity);
      }

      capture(SESSION_START_EVENT, undefined, isPageLoad ? earlyActions[0]?.moment : undefined);
    },
    // At once: an event captured before the session knows of the change would be taken for one of a stale tab.
    { immediate: true, flush: "sync" },
  );

  earlyActions.forEach(replay);

  function flushOnPageHide(): void {
    sendPendingPageView();
    flush({ keepalive: true });
  }

  // `visibilitychange` is the last event a mobile browser reliably fires; `pagehide` covers a desktop tab being closed.
  useEventListener(window, "pagehide", flushOnPageHide);
  useEventListener(document, "visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      flushOnPageHide();
    }
  });
}
