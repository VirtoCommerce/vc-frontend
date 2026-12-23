import { MAX_PATH_LENGTH } from "./constants";
import type { VisitedPageType } from "./types";
import type { RouteLocationGeneric } from "vue-router";

/** A route with its own parameters is stored as its pattern: `/shared-list/:sharingKey` carries a key to the list. */
export function getPagePath(route: Pick<RouteLocationGeneric, "params" | "matched" | "path">): string {
  const hasOwnParams = Object.keys(route.params).some((name) => name !== "pathMatch");

  return ((hasOwnParams && route.matched.at(-1)?.path) || route.path).slice(0, MAX_PATH_LENGTH);
}

export function getVisitedPage(
  route: Pick<RouteLocationGeneric, "params" | "matched" | "path" | "query">,
): VisitedPageType {
  return { path: getPagePath(route), query: route.query };
}
