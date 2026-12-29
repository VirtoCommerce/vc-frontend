import { useRouter } from "vue-router";
import { getOrderRoute, useOrderLinkTarget } from "./useOrderLink";
import type { CustomerOrderType } from "@/core/api/graphql/types";

export function useOrderNavigation() {
  const router = useRouter();
  const linkTarget = useOrderLinkTarget();

  function goToOrderDetails(order: CustomerOrderType): void {
    const orderRoute = router.resolve(getOrderRoute(order.id));

    if (linkTarget.value) {
      globalThis.open(orderRoute.href, linkTarget.value, "noopener,noreferrer");
    } else {
      globalThis.location.href = orderRoute.href;
    }
  }

  return {
    goToOrderDetails,
  };
}
