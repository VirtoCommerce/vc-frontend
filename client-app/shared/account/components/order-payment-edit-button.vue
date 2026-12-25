<template>
  <div class="order-payment-edit-button">
    <VcButton
      :id="textId"
      :aria-labelledby="labelId ? `${textId} ${labelId}` : undefined"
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
      :id="iconId"
      :aria-labelledby="labelId ? `${iconId} ${labelId}` : undefined"
      :disabled="disabled"
      :aria-label="$t('pages.account.order_payment.edit_button')"
      class="order-payment-edit-button__icon"
      size="sm"
      icon="edit"
      variant="outline"
      @click="$emit('click')"
    />
  </div>
</template>

<script setup lang="ts">
import { useComponentId } from "@/ui-kit/composables";

interface IProps {
  disabled?: boolean;
  loading?: boolean;
  /** Id of the element naming the edited section: the buttons then read "Edit <section>". */
  labelId?: string;
}

interface IEmits {
  (event: "click"): void;
}

defineEmits<IEmits>();
defineProps<IProps>();

const componentId = useComponentId("order-payment-edit-button");
const textId = `${componentId}-text`;
const iconId = `${componentId}-icon`;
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
