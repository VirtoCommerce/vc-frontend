<template>
  <div class="order-payment-method">
    <VcLabel :id="labelId">
      {{ $t("pages.account.order_payment.payment_method_label") }}
    </VcLabel>

    <VcWidget :shadow="false">
      <template #default-container>
        <div class="order-payment-method__row">
          <div class="order-payment-method__method">
            <template v-if="paymentMethod">
              <VcImage :src="paymentMethod.logoUrl" alt="" class="order-payment-method__logo" lazy />

              <span>{{ paymentMethod.name }}</span>
            </template>

            <template v-else>
              <VcImage
                src="select-payment.svg"
                alt=""
                class="order-payment-method__logo order-payment-method__logo--placeholder"
                lazy
              />

              <span>{{ $t("common.placeholders.select_payment_method") }}</span>
            </template>
          </div>

          <OrderPaymentEditButton :disabled="disabled" :loading="loading" :label-id="labelId" @click="$emit('edit')" />
        </div>

        <div class="order-payment-method__body">
          <slot />
        </div>
      </template>
    </VcWidget>
  </div>
</template>

<script setup lang="ts">
import { useComponentId } from "@/ui-kit/composables";
import OrderPaymentEditButton from "./order-payment-edit-button.vue";
import type { OrderPaymentMethodType } from "@/core/api/graphql/types";

interface IProps {
  paymentMethod?: OrderPaymentMethodType;
  disabled?: boolean;
  loading?: boolean;
}

interface IEmits {
  (event: "edit"): void;
}

defineEmits<IEmits>();
defineProps<IProps>();

const labelId = useComponentId("order-payment-method-label");
</script>

<style lang="scss">
.order-payment-method {
  &__row {
    @apply flex flex-row items-center justify-between gap-x-3 p-4 shadow-md;

    @media (width >= theme("screens.md")) {
      @apply p-6;
    }
  }

  &__method {
    @apply min-w-0 truncate;
  }

  &__logo {
    @apply me-3.5 inline-block size-8;

    @media (width >= theme("screens.md")) {
      @apply size-9;
    }

    &--placeholder {
      @apply size-10;

      @media (width >= theme("screens.md")) {
        @apply size-12;
      }
    }
  }

  &__body {
    @apply p-5;

    @media (width >= theme("screens.md")) {
      @apply p-6;
    }
  }
}
</style>
