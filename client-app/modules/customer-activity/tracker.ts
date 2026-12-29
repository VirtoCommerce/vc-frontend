import { useEventListener } from "@vueuse/core";
import { watch } from "vue";
import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { Logger } from "@/core/utilities/logger";
import { useUser } from "@/shared/account/composables/useUser";
import { acceptExtraEvents, addExtraEvents } from "./collection";
import { useActivityQueue } from "./composables/useActivityQueue";
import { COLLECT_ANONYMOUS_KEY, COLLECTED_EVENTS, DEBUG_PREFIX, MODULE_ID } from "./constants";
import { createAnalyticsEvents } from "./events";
import { createCollectionGate } from "./gates";
import { getCustomerIdentity, getIdentityKey } from "./identity";
import { readMoment } from "./moment";
import { sendSessionWithOrders } from "./order-session";
import { trackPageViews } from "./page-views";
import { onTrackingReset } from "./reset";
import { createVisitSession } from "./session";
import { getSessionTimeoutMs } from "./session-timeout";
import type { EarlyActionType, TakeOverType } from "./early-actions";
import type { CaptureType, InitOptionsType, MomentType } from "./types";
import type { TrackerEventsType } from "@/core/types/analytics";
import type { Router } from "vue-router";

export function startTracker(
  router: Router,
  landingLocation: string,
  takeOver: TakeOverType,
  { extraEvents, gates, sessionHeaderOrigins }: InitOptionsType = {},
): void {
  const { isEnabled } = useModuleSettings(MODULE_ID);
  const acceptedEvents = acceptExtraEvents(extraEvents);
  const isCollecting = createCollectionGate(gates);
  const visitSession = createVisitSession({
    getTimeoutMs: getSessionTimeoutMs,
    isGuestCollected: () => isEnabled(COLLECT_ANONYMOUS_KEY),
  });
  const { capture, reserve, ensureSessionStarted, joinSession, flush, clear } = useActivityQueue({
    collectedEvents: new Set([...COLLECTED_EVENTS, ...Object.keys(acceptedEvents)]),
    isCollecting,
    readMoment: () => readMoment(router.currentRoute.value),
    visitSession,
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

  onTrackingReset(() => {
    visitSession.reset();
    clear();
  });

  visitSession.arrive(readMoment(router.resolve(landingLocation)));

  const earlyActions = takeOver(createBusEvents());

  // Watched, not read once: a sign-in in another tab replaces the user in place, without a reload.
  watch(
    () => getIdentityKey(getCustomerIdentity(useUser())),
    (_identityKey, previousIdentityKey) => {
      const isPageLoad = previousIdentityKey === undefined;

      if (!isPageLoad) {
        visitSession.changeVisitor(previousIdentityKey, getCustomerIdentity(useUser()));
      }

      ensureSessionStarted(isPageLoad ? earlyActions[0]?.moment : undefined);
    },
    // At once: an event captured before the session knows of the change would be taken for one of a stale tab.
    { immediate: true, flush: "sync" },
  );

  earlyActions.forEach(replay);
  sendSessionWithOrders(joinSession, sessionHeaderOrigins);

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
