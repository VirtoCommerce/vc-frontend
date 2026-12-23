import { useEventListener } from "@vueuse/core";
import { watch } from "vue";
import { useAnalytics } from "@/core/composables/useAnalytics";
import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { useUser } from "@/shared/account/composables/useUser";
import { resetAnonymousId } from "./anonymous-id";
import { acceptExtraEvents, addExtraEvents, createCollectionGate } from "./collection";
import { useActivityQueue } from "./composables/useActivityQueue";
import { COLLECT_ANONYMOUS_KEY, COLLECTED_EVENTS, MODULE_ID, SESSION_START_EVENT, TRACKER_NAME } from "./constants";
import { createAnalyticsEvents } from "./events";
import { getCustomerIdentity, getIdentityKey } from "./identity";
import { readMoment } from "./moment";
import { trackPageViews } from "./page-views";
import { changeVisitor, continueSession, openSession } from "./session";
import { getSessionTimeoutMs } from "./session-timeout";
import type { InitOptionsType } from "./types";
import type { Router } from "vue-router";

export function startTracker(
  router: Router,
  landingLocation: string,
  { extraEvents, gates }: InitOptionsType = {},
): void {
  const { isEnabled } = useModuleSettings(MODULE_ID);
  const acceptedEvents = acceptExtraEvents(extraEvents);
  const isCollecting = createCollectionGate(gates);
  const { capture, flush } = useActivityQueue({
    collectedEvents: new Set([...COLLECTED_EVENTS, ...Object.keys(acceptedEvents)]),
    isCollecting,
    readMoment: () => readMoment(router.currentRoute.value),
    getSession: (moment) => continueSession(moment, getSessionTimeoutMs()),
  });

  // Stored now, also for a visitor not collected until they sign in: the reload a sign-in makes lands elsewhere.
  openSession(readMoment(router.resolve(landingLocation)), getSessionTimeoutMs());

  // Watched, not read once: a sign-in in another tab replaces the user in place, without a reload.
  watch(
    () => getIdentityKey(getCustomerIdentity(useUser())),
    () => {
      // While someone is signed in, so the guest after them, by a sign-out or an expired sign-in, gets a new one.
      if (getCustomerIdentity(useUser()) || !isEnabled(COLLECT_ANONYMOUS_KEY)) {
        resetAnonymousId();
      }

      changeVisitor(readMoment(router.currentRoute.value), getSessionTimeoutMs());
      capture(SESSION_START_EVENT);
    },
    { immediate: true },
  );

  useAnalytics().addTracker({
    meta: { name: TRACKER_NAME },
    events: addExtraEvents(createAnalyticsEvents(capture), acceptedEvents, capture),
  });

  const sendPendingPageView = trackPageViews(router, capture, isCollecting);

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
