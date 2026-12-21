import { useEventListener } from "@vueuse/core";
import { watch } from "vue";
import { useAnalytics } from "@/core/composables/useAnalytics";
import { useUser } from "@/shared/account/composables/useUser";
import { acceptExtraEvents, addExtraEvents, createCollectionGate } from "./collection";
import { useAnalyticsQueue } from "./composables/useAnalyticsQueue";
import { COLLECTED_EVENTS, SESSION_START_EVENT, TRACKER_NAME } from "./constants";
import { createAnalyticsEvents } from "./events";
import { getCustomerIdentity, getIdentityKey } from "./identity";
import { getPagePath } from "./page-path";
import { trackPageViews } from "./page-views";
import { getSession } from "./session";
import type { LandingType } from "./session";
import type { InitOptionsType } from "./types";
import type { Router } from "vue-router";

export function startTracker(
  router: Router,
  landingLocation: string,
  { extraEvents, gates }: InitOptionsType = {},
): void {
  const acceptedEvents = acceptExtraEvents(extraEvents);
  const isCollecting = createCollectionGate(gates);
  const landingRoute = router.resolve(landingLocation);
  const landing: LandingType = { path: getPagePath(landingRoute), query: landingRoute.query };
  const { capture, flush } = useAnalyticsQueue({
    collectedEvents: new Set([...COLLECTED_EVENTS, ...Object.keys(acceptedEvents)]),
    isCollecting,
    resolvePagePath: () => getPagePath(router.currentRoute.value),
    getSession: () => getSession(landing),
  });

  // Stored now, also for a visitor not collected until they sign in: the reload a sign-in makes lands elsewhere.
  getSession(landing);

  // Watched, not read once: a sign-in in another tab replaces the user in place, without a reload.
  watch(
    () => getIdentityKey(getCustomerIdentity(useUser())),
    () => capture(SESSION_START_EVENT),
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
