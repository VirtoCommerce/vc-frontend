<template>
  <VcEmptyPage
    class="order-payment-result"
    :class="{ 'order-payment-result--failure': !success }"
    :icon="success ? 'outline-payment-successful' : 'outline-payment-failed'"
    image="basket.jpg"
    :status-color="success ? 'success' : 'danger'"
    :has-bg-image="false"
    bg-color="transparent"
    no-padding
  >
    <VcTypography ref="title" tag="h1" tabindex="-1" class="order-payment-result__title">
      {{ $t(success ? "pages.account.order_payment.success.title" : "pages.account.order_payment.failure.title") }}
    </VcTypography>

    <VcTypography tag="h4">
      {{ $t("pages.account.order_payment.processed_title", [order.number]) }}
    </VcTypography>

    <div class="order-payment-result__details">
      <div class="order-payment-result__detail">
        <span class="order-payment-result__label">
          {{ $t("pages.account.order_payment.order_date") }}
        </span>
        {{ $d(order.createdDate) }}
      </div>

      <div class="order-payment-result__detail">
        <span class="order-payment-result__label">
          {{ $t("pages.account.order_payment.status_label") }}
        </span>

        {{ order.statusDisplayValue }}
      </div>
    </div>

    <p class="order-payment-result__text">
      {{ $t(success ? "pages.account.order_payment.success.text" : "pages.account.order_payment.failure.text") }}
    </p>

    <div class="order-payment-result__actions">
      <template v-if="success">
        <VcButton
          :to="{ name: 'OrderDetails', params: { orderId: order.id }, replace: true }"
          variant="outline"
          prepend-icon="chevron-left"
        >
          {{ $t("pages.account.order_payment.back_to_order_button") }}
        </VcButton>

        <VcButton :to="{ name: 'Orders', replace: true }">
          {{ $t("pages.account.order_payment.orders_list_button") }}
        </VcButton>

        <VcButton v-if="!!continue_shopping_link" :external-link="continue_shopping_link">
          {{ $t("pages.account.order_payment.continue_shopping_button") }}
        </VcButton>

        <VcButton v-else to="/">
          {{ $t("pages.account.order_payment.continue_shopping_button") }}
        </VcButton>
      </template>

      <template v-else>
        <VcButton min-width="12rem" prepend-icon="reset" @click="$emit('tryAgain')">
          {{ $t("pages.account.order_payment.try_again_button") }}
        </VcButton>

        <VcButton
          :to="{ name: 'OrderDetails', params: { orderId: order.id }, replace: true }"
          variant="outline"
          prepend-icon="chevron-left"
        >
          {{ $t("pages.account.order_payment.back_to_order_button") }}
        </VcButton>
      </template>
    </div>
  </VcEmptyPage>
</template>

<script setup lang="ts">
import { onMounted, useTemplateRef } from "vue";
import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { MODULE_XAPI_KEYS } from "@/core/constants/modules";
import type { CustomerOrderType } from "@/core/api/graphql/types";
import type { VcTypography } from "@/ui-kit/components";

interface IProps {
  order: CustomerOrderType;
  success?: boolean;
}

interface IEmits {
  (event: "tryAgain"): void;
}

defineEmits<IEmits>();
defineProps<IProps>();

const { getModuleSettings } = useModuleSettings(MODULE_XAPI_KEYS.MODULE_ID);

const { continue_shopping_link } = getModuleSettings({
  [MODULE_XAPI_KEYS.CONTINUE_SHOPPING_LINK]: "continue_shopping_link",
});

const title = useTemplateRef<InstanceType<typeof VcTypography>>("title");

// Focus the heading so a screen reader voices the outcome.
onMounted(() => {
  title.value?.$el.focus();
});
</script>

<style lang="scss">
.order-payment-result {
  $failure: "";

  &--failure {
    $failure: &;
  }

  &__title {
    @apply order-first mb-3;
  }

  &__details {
    @apply gap-x-4;

    @media (width >= theme("screens.md")) {
      @apply flex;
    }
  }

  &__detail {
    @apply text-sm;
  }

  &__label {
    @apply font-bold;
  }

  &__text {
    @apply mb-8 mt-4 max-w-md text-base;
  }

  &__actions {
    @apply flex flex-wrap justify-center gap-5;

    @media (width >= theme("screens.sm")) {
      @apply justify-start;
    }

    #{$failure} & {
      @apply gap-3;
    }
  }
}
</style>
