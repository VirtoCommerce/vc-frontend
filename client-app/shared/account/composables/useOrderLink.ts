import { computed, toValue } from "vue";
import { useBrowserTarget } from "@/core/composables";
import { BrowserTargetType } from "@/core/enums";
import { ROUTES } from "@/router/routes/constants";
import type { CustomerOrderType } from "@/core/api/graphql/types";
import type { MaybeRefOrGetter } from "vue";

export function getOrderRoute(order: CustomerOrderType) {
  return { name: ROUTES.ORDER_DETAILS.NAME, params: { orderId: order.id } };
}

export function useOrderLinkTarget() {
  const { browserTarget } = useBrowserTarget();

  return computed(() => (browserTarget.value === BrowserTargetType.BLANK ? "_blank" : undefined));
}

/** The link to an order's details, opened where the store settings say. */
export function useOrderLink(order: MaybeRefOrGetter<CustomerOrderType>) {
  const orderRoute = computed(() => getOrderRoute(toValue(order)));
  const linkTarget = useOrderLinkTarget();

  return { orderRoute, linkTarget };
}
