<template>
  <VcItemCard
    class="order-card"
    :title="item.number"
    :to="orderRoute"
    :target="linkTarget"
    :description="$d(item.createdDate)"
    :meta="meta"
  >
    <template #value>
      <span v-for="total in getDisplayTotals(item)" :key="total.currency.code" class="order-card__total">
        {{ total.formattedAmount }}
      </span>
    </template>

    <template #status>
      <span class="order-card__status">
        <ExtensionPoint
          v-if="$canRenderExtensionPoint('orderListItem', EXTENSION_NAMES.orderListItem.badge, item)"
          :name="EXTENSION_NAMES.orderListItem.badge"
          category="orderListItem"
          :order="item"
        />

        <OrderStatus :status="item.status" :display-value="item.statusDisplayValue" wrap />
      </span>
    </template>
  </VcItemCard>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { getDisplayTotals } from "@/core/utilities";
import { EXTENSION_NAMES } from "@/shared/common/constants/extensionPointsNames";
import { useOrderLink } from "../composables/useOrderLink";
import { isBuyerShownInOrders } from "../utils";
import OrderStatus from "./order-status.vue";
import type { OrderScopeType } from "../types";
import type { CustomerOrderType } from "@/core/api/graphql/types";

interface IProps {
  item: CustomerOrderType;
  orderScope: OrderScopeType;
}

const props = defineProps<IProps>();

const { t } = useI18n();
const { orderRoute, linkTarget } = useOrderLink(() => props.item);

const meta = computed<VcItemCardMetaType[]>(() => [
  // Only the choice of the buyer or the PO is the table's: the card shows the payment method, not the invoice.
  isBuyerShownInOrders(props.orderScope)
    ? { icon: "user", hiddenLabel: t("pages.account.orders.buyer_name_label"), text: props.item.customerName }
    : {
        icon: "hash",
        hiddenLabel: t("pages.account.orders.purchase_number_label"),
        text: props.item.purchaseOrderNumber,
      },
  {
    icon: "credit-card",
    hiddenLabel: t("pages.account.orders.payment_type_label"),
    text: props.item.inPayments?.[0]?.paymentMethod?.name,
  },
]);
</script>

<style lang="scss">
.order-card {
  &__status {
    // The badge wraps before the status rather than squeezing it.
    @apply flex flex-wrap items-center justify-end gap-x-1.5 gap-y-0.5;
  }

  &__total {
    @apply block;
  }
}
</style>
