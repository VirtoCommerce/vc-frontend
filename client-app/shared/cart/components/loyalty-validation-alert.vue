<template>
  <output
    v-if="messages.length"
    :id="LOYALTY_VALIDATION_ALERT_ELEMENT_ID"
    tabindex="-1"
    :aria-labelledby="LOYALTY_VALIDATION_ALERT_ELEMENT_ID"
    aria-live="polite"
    class="loyalty-validation-alert"
  >
    <VcAlert
      v-for="message in messages"
      :key="message.code"
      color="warning"
      size="sm"
      variant="solid-light"
      icon
      :data-test-id="`loyalty-validation-alert-${message.code}`"
    >
      {{ message.text }}
    </VcAlert>
  </output>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useFullCart, getLoyaltyValidationMessages } from "@/shared/cart";
import { LOYALTY_VALIDATION_ALERT_ELEMENT_ID } from "@/shared/cart/constants";
import { LOYALTY_VALIDATION_ERROR_COMPACT_MESSAGE_KEYS } from "@/shared/cart/enums";

const { t, te } = useI18n();
const { loyaltyValidationErrors } = useFullCart();

const messages = computed(() =>
  getLoyaltyValidationMessages(loyaltyValidationErrors.value, {
    translate: (key, params) => t(key, params),
    messageKeys: LOYALTY_VALIDATION_ERROR_COMPACT_MESSAGE_KEYS,
    hasTranslation: (key) => te(key),
  }),
);
</script>

<style lang="scss">
.loyalty-validation-alert {
  @apply flex flex-col gap-y-2;
}
</style>
