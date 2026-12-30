<template>
  <VcLayout v-if="placedOrder" sidebar-position="right" sticky>
    <VcWidget size="lg">
      <template #default-container>
        <div class="flex flex-row items-center justify-between space-x-3 p-4 shadow-lg md:p-6">
          <div class="min-w-0 truncate">
            <VcImage :src="payment?.paymentMethod?.logoUrl" class="mr-3.5 inline-block size-8 md:size-9" lazy />

            <span>{{ payment?.paymentMethod?.name }}</span>
          </div>
        </div>

        <div class="p-5 md:p-6">
          <VcAlert
            v-if="isRefused"
            class="mb-5"
            color="danger"
            size="sm"
            variant="soft"
            icon
            :title="$t('pages.payment_result.subtitle.failed', [placedOrder.number])"
            data-test-id="payment-refused-section"
          >
            {{ $t("pages.payment_result.text.failed") }}
          </VcAlert>

          <PaymentProcessingRedirection
            v-if="paymentMethodType === PaymentActionType.Redirection"
            :order="placedOrder"
          />

          <PaymentProcessingAuthorizeNet
            v-else-if="paymentTypeName === 'AuthorizeNetPaymentMethod'"
            :order="placedOrder"
            @success="onPaymentResult(true)"
            @fail="onPaymentResult(false)"
          />

          <PaymentProcessingCyberSource
            v-else-if="paymentTypeName === 'CyberSourcePaymentMethod'"
            :order="placedOrder"
            @success="onPaymentResult(true)"
            @fail="onPaymentResult(false)"
          />

          <PaymentProcessingDatatrans
            v-else-if="paymentTypeName === 'DatatransPaymentMethod'"
            :order="placedOrder"
            @success="onPaymentResult(true)"
            @fail="onPaymentResult(false)"
          />

          <ExtensionPointList
            v-else-if="paymentTypeName"
            category="paymentPage"
            :condition-params="{ order: placedOrder, paymentTypeName }"
            :order="placedOrder"
            :payment-type-name="paymentTypeName"
            @success="onPaymentResult(true)"
            @fail="onPaymentResult(false)"
          />
        </div>
      </template>
    </VcWidget>

    <template #sidebar>
      <OrderSummary :cart="placedOrder" :no-shipping="allOrderItemsAreDigital" />
    </template>
  </VcLayout>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { OrderSummary, useCheckout } from "@/shared/checkout";
import { PaymentActionType, PaymentProcessingRedirection, usePayment } from "@/shared/payment";
import type { PaymentInType } from "@/core/api/graphql/types";
import PaymentProcessingAuthorizeNet from "@/shared/payment/components/payment-processing-authorize-net.vue";
import PaymentProcessingCyberSource from "@/shared/payment/components/payment-processing-cyber-source.vue";
import PaymentProcessingDatatrans from "@/shared/payment/components/payment-processing-datatrans.vue";

const router = useRouter();
const route = useRoute();
const { placedOrder, allOrderItemsAreDigital } = useCheckout();
const { selectedSavedCardId } = usePayment();

const payment = computed<PaymentInType | undefined>(() => placedOrder.value!.inPayments[0]);
const paymentMethodType = computed<number | undefined>(() => payment.value?.paymentMethod?.paymentMethodType);
const paymentTypeName = computed<string | undefined>(() => payment.value?.paymentMethod?.typeName);
/** The cart's payment of this order was refused; the order waits for another try here. */
const isRefused = computed(() => route.query.refused === "1");

async function onPaymentResult(success: boolean) {
  await router.replace({
    name: "CheckoutPaymentResult",
    params: { status: success ? "success" : "failure" },
    query: !success && selectedSavedCardId.value ? { card: selectedSavedCardId.value } : undefined,
  });
}
</script>
