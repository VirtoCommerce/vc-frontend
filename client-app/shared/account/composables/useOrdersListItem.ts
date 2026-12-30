import { computed, toValue } from "vue";
import { useI18n } from "vue-i18n";
import { getDisplayTotals } from "@/core/utilities";
import { useModal } from "@/shared/modal";
import OrderReorderModal from "../components/orders/order-reorder-modal.vue";
import { isBuyerShownInOrders, sumUnits } from "../utils";
import { useOrderLink } from "./useOrderLink";
import type { OrderScopeType } from "../types";
import type { CustomerOrderType } from "@/core/api/graphql/types";
import type { MaybeRefOrGetter } from "vue";

/** What the row and the card of the orders list show and do with an order. */
export function useOrdersListItem(order: MaybeRefOrGetter<CustomerOrderType>, scope: MaybeRefOrGetter<OrderScopeType>) {
  const { t, n } = useI18n();
  const { orderRoute, linkTarget } = useOrderLink(order);
  const { openModal } = useModal();

  // Gifts are not what the customer ordered: order details lists them apart and reorder leaves them out.
  const items = computed(() => (toValue(order).items ?? []).filter((item) => !item.isGift));
  const matchedIds = computed(() => toValue(order).matchedLineItemIds ?? []);
  const matchedOrderedItems = computed(() => items.value.filter((item) => matchedIds.value.includes(item.id)));
  // Without the gift the order would not show why the search found it.
  const matchedItems = computed(() => [
    ...matchedOrderedItems.value,
    ...(toValue(order).items ?? []).filter((item) => item.isGift && matchedIds.value.includes(item.id)),
  ]);
  const sortedItems = computed(() => [
    ...matchedOrderedItems.value,
    ...items.value.filter((item) => !matchedIds.value.includes(item.id)),
  ]);

  const units = computed(() => sumUnits(items.value));
  const unitsLabel = computed(() => t("pages.account.orders.quick_list.units", { n: n(units.value) }, units.value));
  const itemsLabel = computed(() =>
    t("pages.account.orders.quick_list.items", { n: n(items.value.length) }, items.value.length),
  );
  const totals = computed(() => getDisplayTotals(toValue(order)));

  const isBuyerShown = computed(() => isBuyerShownInOrders(toValue(scope)));
  const buyerName = computed(() => (isBuyerShown.value ? toValue(order).customerName : undefined));
  const purchaseOrder = computed(() => {
    const number = toValue(order).purchaseOrderNumber;
    return !isBuyerShown.value && number ? t("pages.account.orders.quick_list.purchase_order", { number }) : undefined;
  });
  const invoice = computed(() => {
    const number = toValue(order).inPayments?.[0]?.number;
    return number ? t("pages.account.orders.quick_list.invoice", { number }) : undefined;
  });

  function openReorder(event: MouseEvent): void {
    openModal({
      component: OrderReorderModal,
      props: { order: toValue(order) },
      triggerElement: event.currentTarget as HTMLElement,
    });
  }

  return {
    matchedItems,
    sortedItems,
    units,
    unitsLabel,
    itemsLabel,
    totals,
    buyerName,
    purchaseOrder,
    invoice,
    orderRoute,
    linkTarget,
    openReorder,
  };
}
