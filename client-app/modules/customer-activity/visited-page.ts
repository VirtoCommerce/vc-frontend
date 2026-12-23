import { isEqual } from "lodash-es";
import { START_LOCATION } from "vue-router";
import { MAX_PATH_LENGTH } from "./constants";
import type { VisitedPageType } from "./types";
import type { RouteLocationGeneric, RouteLocationNormalizedGeneric, Router } from "vue-router";

export function getVisitedPage(route: RouteLocationGeneric): VisitedPageType {
  return { path: getPagePath(route), query: route.query };
}

/** A route with its own parameters is stored as its pattern: `/shared-list/:sharingKey` carries a key to the list. */
function getPagePath(route: RouteLocationGeneric): string {
  const hasOwnParams = Object.keys(route.params).some((name) => name !== "pathMatch");

  return ((hasOwnParams && route.matched.at(-1)?.path) || route.path).slice(0, MAX_PATH_LENGTH);
}

/**
 * Calls back for every page shown: not for a navigation that failed, nor for one to an anchor of the same page.
 * @returns a function that stops it
 */
export function onPageShown(router: Router, callback: (route: RouteLocationNormalizedGeneric) => void): () => void {
  return router.afterEach((to, from, failure) => {
    if (!failure && !isAnchorOfSamePage(to, from)) {
      callback(to);
    }
  });
}

function isAnchorOfSamePage(to: RouteLocationNormalizedGeneric, from: RouteLocationNormalizedGeneric): boolean {
  return from !== START_LOCATION && to.hash !== from.hash && to.path === from.path && isEqual(to.query, from.query);
}
