<template>
  <div class="order-payment-edit-button">
    <VcButton
      :disabled="disabled"
      :loading="loading"
      size="sm"
      variant="outline"
      class="order-payment-edit-button__text"
      @click="$emit('click')"
    >
      {{ $t("pages.account.order_payment.edit_button") }}
    </VcButton>

    <VcButton
      :disabled="disabled"
      :aria-label="$t('pages.account.order_payment.edit_button')"
      class="order-payment-edit-button__icon"
      size="sm"
      icon="edit"
      variant="outline"
      @click="disabled ? null : $emit('click')"
    />
  </div>
</template>

<script setup lang="ts">
interface IProps {
  disabled?: boolean;
  loading?: boolean;
}

interface IEmits {
  (event: "click"): void;
}

defineEmits<IEmits>();
defineProps<IProps>();
</script>

<style lang="scss">
.order-payment-edit-button {
  &__text {
    @apply hidden self-start;

    @media (width >= theme("screens.md")) {
      @apply inline-flex;
    }

    @media print {
      @apply hidden;
    }
  }

  &__icon {
    @media (width >= theme("screens.md")) {
      @apply hidden;
    }
  }
}
</style>
