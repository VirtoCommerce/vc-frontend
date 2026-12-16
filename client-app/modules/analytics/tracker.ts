import { useEventListener } from "@vueuse/core";
import { watch } from "vue";
import { useAnalytics } from "@/core/composables/useAnalytics";
import { useUser } from "@/shared/account/composables/useUser";
import { acceptExtraEvents, addExtraEvents, createCollectionGate } from "./collection";
import { useAnalyticsQueue } from "./composables/useAnalyticsQueue";
import { COLLECTED_EVENTS, SESSION_START_EVENT, TRACKER_NAME } from "./constants";
import { createAnalyticsEvents } from "./events";
import { getCustomerIdentity } from "./identity";
import { getPagePath } from "./page-path";
import { trackPageViews } from "./page-views";
import { getSession, startSessionFor } from "./session";
import type { InitOptionsType } from "./types";
import type { Router } from "vue-router";

export function startTracker(router: Router, { extraEvents, gates }: InitOptionsType = {}): void {
  const acceptedEvents = acceptExtraEvents(extraEvents);
  const isCollecting = createCollectionGate(gates);
  const resolvePagePath = (): string => getPagePath(router);
  const { capture, flush } = useAnalyticsQueue({
    collectedEvents: new Set([...COLLECTED_EVENTS, ...Object.keys(acceptedEvents)]),
    isCollecting,
    resolvePagePath,
  });

  // Read now, also for a visitor not collected until they sign in: by then the landing page and the campaign are gone.
  getSession(resolvePagePath);

  // Watched, not read once: a sign-in in another tab replaces the user in place, without a reload.
  watch(
    () => {
      if (!isCollecting()) {
        return undefined;
      }

      const identity = getCustomerIdentity(useUser());
      return identity ? `${identity.userId}|${identity.organizationId ?? ""}` : "";
    },
    (identityKey) => {
      if (identityKey !== undefined && startSessionFor(identityKey)) {
        capture(SESSION_START_EVENT);
      }
    },
    { immediate: true },
  );

  useAnalytics().addTracker({
    meta: { name: TRACKER_NAME },
    events: addExtraEvents(createAnalyticsEvents(capture), acceptedEvents, capture),
  });

  trackPageViews(router, capture, isCollecting);

  // `visibilitychange` is the last event a mobile browser reliably fires; `pagehide` covers a desktop tab being closed.
  useEventListener(window, "pagehide", flush);
  useEventListener(document, "visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      flush();
    }
  });
}
