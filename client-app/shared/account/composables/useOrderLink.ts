import { computed, toValue } from "vue";
import { useBrowserTarget } from "@/core/composables";
import { BrowserTargetType } from "@/core/enums";
import { ROUTES } from "@/router/routes/constants";
import type { CustomerOrderType } from "@/core/api/graphql/types";
import type { MaybeRefOrGetter } from "vue";

/** The link to an order's details, opened where the store settings say. */
export function useOrderLink(order: MaybeRefOrGetter<CustomerOrderType>) {
  const { browserTarget } = useBrowserTarget();

  const orderRoute = computed(() => ({
    name: ROUTES.ORDER_DETAILS.NAME,
    params: { orderId: toValue(order).id },
  }));
  const linkTarget = computed(() => (browserTarget.value === BrowserTargetType.BLANK ? "_blank" : undefined));

  return { orderRoute, linkTarget };
}
