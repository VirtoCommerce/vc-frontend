import { getSlugRoutePermalink } from "@/shared/layout/composables/usePageLayout";
import { getVisitedPage } from "./page-path";
import { getRoutePageType, resolveSlugPageType } from "./page-type";
import type { CaptureOptionsType, CaptureType } from "./types";
import type { RouteLocationNormalizedGeneric, Router } from "vue-router";

/**
 * Sent after the navigation: only then is the route resolved, and the view can say which page it was.
 * Returns what sends a view still waiting for its type at once, untyped, for a page about to be left.
 */
export function trackPageViews(router: Router, capture: CaptureType, isCollecting: () => boolean): () => void {
  let sendPendingView: (() => void) | undefined;

  function sendPageView(route: RouteLocationNormalizedGeneric): void {
    // A slug page left before its type came back was still viewed: it goes out untyped, ahead of the next view.
    sendPendingView?.();

    // Asked now, not only on capture: a view still waiting for its type must not go out once the gate opens.
    if (!isCollecting()) {
      return;
    }

    // Fixed now: a view that waits for its type is sent when the visitor may already be on another page.
    const viewed: CaptureOptionsType = { page: getVisitedPage(route), occurredDate: new Date() };

    function capturePageView(pageType: string | undefined): void {
      capture("$pageview", { route_name: route.name ? String(route.name) : undefined, page_type: pageType }, viewed);
    }

    const routePageType = getRoutePageType(route);
    const permalink = getSlugRoutePermalink(route);
    if (routePageType !== undefined || permalink === undefined) {
      capturePageView(routePageType);
      return;
    }

    let isSent = false;
    function send(pageType?: string): void {
      if (isSent) {
        return;
      }
      isSent = true;
      sendPendingView = undefined;
      capturePageView(pageType);
    }

    async function sendWhenTyped(slug: string): Promise<void> {
      send(await resolveSlugPageType(slug));
    }

    sendPendingView = () => send();
    void sendWhenTyped(permalink);
  }

  // Started after the first navigation, which `afterEach` no longer reports.
  sendPageView(router.currentRoute.value);

  router.afterEach((to, _from, failure) => {
    if (!failure) {
      sendPageView(to);
    }
  });

  return () => sendPendingView?.();
}
