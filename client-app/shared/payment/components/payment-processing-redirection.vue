<template>
  <div class="payment-processing-redirection">
    <!-- Initialization Error -->
    <p v-if="initializationError" class="payment-processing-redirection__error">
      {{ initializationError }}
    </p>

    <!-- Main -->
    <div v-else-if="initialized" class="payment-processing-redirection__content">
      <VcImage src="paysafecard.webp" alt="paysafecard" class="payment-processing-redirection__image" lazy />

      <p v-html-safe="$t('shared.payment.redirection.text', [$t('shared.payment.bank_card_form.pay_now_button')])" />

      <VcButton
        :title="redirectUrl ? undefined : $t('shared.payment.redirection.errors.missing_link')"
        :disabled="!redirectUrl"
        class="payment-processing-redirection__button"
        @click="redirect"
      >
        {{ $t("shared.payment.bank_card_form.pay_now_button") }}
      </VcButton>
    </div>

    <!-- Loader -->
    <VcLoaderWithText v-else />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { initializePayment } from "@/core/api/graphql";
import { PaymentActionType } from "../types";
import type { CustomerOrderType } from "@/core/api/graphql/types";

interface IProps {
  order: CustomerOrderType;
  disabled?: boolean;
}

const props = defineProps<IProps>();

const initialized = ref(false);
const initializationError = ref<string>();
const redirectUrl = ref<string>();

const { t } = useI18n();

async function initPayment() {
  const { isSuccess, paymentActionType, actionRedirectUrl, errorMessage } = await initializePayment({
    orderId: props.order.id,
    paymentId: props.order.inPayments[0].id,
  });

  if (paymentActionType !== PaymentActionType[PaymentActionType.Redirection]) {
    initializationError.value = t("shared.payment.redirection.errors.incorrect_payment_method");
    return;
  }

  if (isSuccess) {
    redirectUrl.value = actionRedirectUrl;
    initialized.value = true;
  } else {
    initializationError.value = errorMessage;
  }
}

function redirect() {
  if (redirectUrl.value) {
    location.href = redirectUrl.value;
  }
}

void initPayment();
</script>

<style lang="scss">
.payment-processing-redirection {
  &__error {
    @apply text-center font-bold text-danger;

    @media (width >= theme("screens.md")) {
      @apply text-start;
    }
  }

  &__content {
    @apply text-center;

    @media (width >= theme("screens.md")) {
      @apply pb-4 pt-10;
    }
  }

  &__image {
    @apply mb-2 inline-block;

    @media (width >= theme("screens.md")) {
      @apply mb-3;
    }
  }

  &__button {
    @apply mt-3 w-full;

    @media (width >= theme("screens.md")) {
      @apply mt-12 w-auto;
    }
  }
}
</style>
