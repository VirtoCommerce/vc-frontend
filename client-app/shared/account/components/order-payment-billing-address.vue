<template>
  <div class="order-payment-billing-address">
    <VcLabel>
      {{ $t("pages.account.order_payment.billing_address_label") }}
    </VcLabel>

    <VcWidget :shadow="false">
      <div class="order-payment-billing-address__content">
        <!-- TODO: create an atom component to display address -->
        <div class="order-payment-billing-address__address">
          <span class="order-payment-billing-address__name">
            {{ address?.firstName }}
            {{ address?.lastName }}
          </span>

          <p class="order-payment-billing-address__line">
            {{ address?.countryCode }}
            {{ address?.regionName }}
            {{ address?.city }}
            {{ address?.line1 }}
            {{ address?.line2 }}
            {{ address?.postalCode }}
          </p>

          <p class="order-payment-billing-address__contact">
            {{ address?.phone }}
          </p>

          <p class="order-payment-billing-address__contact">
            {{ address?.email }}
          </p>
        </div>

        <OrderPaymentEditButton
          :disabled="disabled"
          :loading="loading"
          class="order-payment-billing-address__edit"
          @click="$emit('edit')"
        />
      </div>
    </VcWidget>
  </div>
</template>

<script setup lang="ts">
import OrderPaymentEditButton from "./order-payment-edit-button.vue";
import type { OrderAddressType } from "@/core/api/graphql/types";

interface IProps {
  address?: OrderAddressType;
  disabled?: boolean;
  loading?: boolean;
}

interface IEmits {
  (event: "edit"): void;
}

defineEmits<IEmits>();
defineProps<IProps>();
</script>

<style lang="scss">
.order-payment-billing-address {
  &__content {
    @apply flex flex-row justify-between space-x-3;
  }

  &__address {
    @apply min-w-0 text-sm;
  }

  &__name {
    @apply line-clamp-2 font-bold;
  }

  &__line {
    @apply line-clamp-3;
  }

  &__contact {
    @apply truncate;
  }

  &__edit {
    @apply self-start;

    @media (width >= theme("screens.md")) {
      @apply self-center;
    }
  }
}
</style>
