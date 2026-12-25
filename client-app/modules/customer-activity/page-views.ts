import { getSlugRoutePermalink } from "@/shared/layout/composables/usePageLayout";
import { PAGE_VIEW_EVENT } from "./constants";
import { readMoment } from "./moment";
import { getRoutePageType, resolveSlugPageType } from "./page-type";
import { onPageShown } from "./visited-page";
import type { MomentType, ReserveType } from "./types";
import type { RouteLocationNormalizedGeneric, Router } from "vue-router";

type PageViewsType = {
  /** For a page viewed before the views were tracked, as of then. */
  sendPageView: (route: RouteLocationNormalizedGeneric, viewed: MomentType) => void;
  /** Sends a view still waiting for its type at once, untyped, for a page about to be left. */
  sendPendingPageView: () => void;
};

/** Sent after the navigation: only then is the route resolved, and the view can say which page it was. */
export function trackPageViews(router: Router, reserve: ReserveType): PageViewsType {
  let sendPendingView: (() => void) | undefined;

  // Its moment is fixed now: by the time a view gets its type, the visitor may be on another page, or be someone else.
  function sendPageView(route: RouteLocationNormalizedGeneric, viewed: MomentType): void {
    // A slug page left before its type came back was still viewed: it goes out untyped, ahead of the next view.
    sendPendingView?.();

    const capture = reserve(PAGE_VIEW_EVENT, viewed);

    if (!capture) {
      return;
    }

    const capturePageView = (pageType: string | undefined): void =>
      capture({ route_name: route.name ? String(route.name) : undefined, page_type: pageType });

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

  onPageShown(router, (route) => sendPageView(route, readMoment(route)));

  return { sendPageView, sendPendingPageView: () => sendPendingView?.() };
}
