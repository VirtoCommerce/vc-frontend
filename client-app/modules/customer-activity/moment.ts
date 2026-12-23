import { useUser } from "@/shared/account/composables/useUser";
import { getCustomerIdentity } from "./identity";
import { getVisitedPage } from "./page-path";
import type { MomentType } from "./types";
import type { RouteLocationGeneric } from "vue-router";

export function readMoment(route: RouteLocationGeneric): MomentType {
  return { identity: getCustomerIdentity(useUser()), occurredDate: new Date(), page: getVisitedPage(route) };
}
