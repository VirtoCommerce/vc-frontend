<template>
  <div class="order-data">
    <div v-if="order.createdDate">
      <span class="order-data__label"> {{ $t("common.labels.created") }}: </span>
      {{ $d(order.createdDate) }}
    </div>

    <div v-if="order.status" class="order-data__status">
      <span class="order-data__label"> {{ $t("common.labels.status") }}: </span>

      <OrderStatus :status="order.status" :display-value="order.statusDisplayValue" />
    </div>

    <VcAlert
      v-if="order.cancelReason"
      class="order-data__cancel-reason"
      :color="cancelReasonColor"
      icon="exclamation-circle"
      variant="tonal"
    >
      {{ order.cancelReason }}
    </VcAlert>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useOrderView } from "../composables/useOrderView";
import OrderStatus from "./order-status.vue";
import type { CustomerOrderType } from "@/core/api/graphql/types";

interface IProps {
  order: CustomerOrderType;
}

const props = defineProps<IProps>();

const { isCancelled } = useOrderView(() => props.order);

const cancelReasonColor = computed(() => (isCancelled.value ? "danger" : "warning"));
</script>

<style lang="scss">
.order-data {
  @apply flex flex-col gap-1.5 text-sm;

  &__label {
    @apply font-black;
  }

  &__status {
    @apply flex items-center gap-2;
  }

  &__cancel-reason {
    @apply mt-2.5;
  }
}
</style>
