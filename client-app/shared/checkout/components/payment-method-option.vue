<template>
  <div class="payment-method-option">
    <VcImage :src="method.logoUrl" class="payment-method-option__logo" lazy />

    <div class="payment-method-option__name">
      {{ method.name }}
    </div>

    <div class="payment-method-option__action">
      <VcIcon v-if="selected" :size="24" color="--color-success-600" name="circle-check" />

      <VcButton v-else variant="outline" size="sm" class="payment-method-option__select" @click="$emit('select')">
        {{ $t("shared.checkout.payment_method_modal.select_button") }}
      </VcButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { PaymentMethodType } from "@/core/api/graphql/types";

interface IProps {
  method: PaymentMethodType;
  selected?: boolean;
}

interface IEmits {
  (event: "select"): void;
}

defineEmits<IEmits>();
defineProps<IProps>();
</script>

<style lang="scss">
.payment-method-option {
  @apply flex items-center justify-between space-x-4 px-5 py-6;

  @media (width >= theme("screens.lg")) {
    @apply py-4;
  }

  &__logo {
    @apply size-10;
  }

  &__name {
    @apply grow overflow-hidden text-ellipsis;
  }

  &__action {
    @apply flex w-20 items-center justify-end;

    @media (width >= theme("screens.lg")) {
      @apply justify-center;
    }
  }

  &__select {
    @apply flex-none;
  }
}
</style>
