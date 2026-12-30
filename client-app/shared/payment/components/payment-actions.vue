<template>
  <div class="payment-actions">
    <PaymentPolicies />

    <VcButton
      v-if="!hideButton"
      :disabled="disabled"
      :loading="loading"
      class="payment-actions__button"
      data-test-id="pay-now-button"
      @click="emit('pay')"
    >
      {{ $t("shared.payment.bank_card_form.pay_now_button") }}
    </VcButton>
  </div>
</template>

<script setup lang="ts">
import PaymentPolicies from "./payment-policies.vue";

interface IProps {
  disabled?: boolean;
  loading?: boolean;
  hideButton?: boolean;
}

interface IEmits {
  (event: "pay"): void;
}

const emit = defineEmits<IEmits>();

defineProps<IProps>();
</script>

<style lang="scss">
.payment-actions {
  @apply mt-6 flex flex-col items-center gap-x-6 gap-y-4;

  @media (width >= theme("screens.md")) {
    @apply flex-row;
  }

  @media (width >= theme("screens.xl")) {
    @apply mt-8;
  }

  &__button {
    @apply flex-1;

    @media (width >= theme("screens.md")) {
      @apply order-first flex-none;
    }
  }
}
</style>
