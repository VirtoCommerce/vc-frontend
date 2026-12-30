<template>
  <div v-if="order" class="order-payment">
    <OrderPaymentResult v-if="executed" :order="order" :success="success" @try-again="tryAgain" />

    <template v-else>
      <VcBreadcrumbs :items="breadcrumbs" />

      <VcTypography tag="h1">
        {{ $t("pages.account.order_payment.title") }}
      </VcTypography>

      <VcLayout sidebar-position="right">
        <VcWidget size="lg">
          <!-- region Billing address -->
          <OrderPaymentBillingAddress
            :address="payment?.billingAddress"
            :disabled="loading"
            :loading="changeAddressLoading"
            @edit="showEditAddressModal"
          />
          <!-- endregion Billing address -->

          <!-- region Payment method -->
          <OrderPaymentMethod
            :payment-method="isPaymentAvailable ? payment?.paymentMethod : undefined"
            :disabled="loading"
            :loading="changeMethodLoading"
            class="order-payment__method"
            @edit="showChangePaymentMethodModal"
          >
            <PaymentProcessingRedirection
              v-if="paymentMethodType === PaymentActionType.Redirection"
              :order="order"
              :disabled="loading"
            />

            <template v-else-if="isPaymentAvailable">
              <PaymentProcessingManual v-if="paymentMethodCode === 'DefaultManualPaymentMethod'" />

              <PaymentProcessingAuthorizeNet
                v-else-if="paymentMethodCode === 'AuthorizeNetPaymentMethod'"
                :order="order"
                :disabled="loading"
                @success="success = true"
                @fail="onCardPaymentFailed"
              />

              <PaymentProcessingCyberSource
                v-else-if="paymentMethodCode === 'CyberSourcePaymentMethod'"
                :order="order"
                @success="success = true"
                @fail="failure = true"
              />

              <PaymentProcessingDatatrans
                v-else-if="paymentMethodCode === 'DatatransPaymentMethod'"
                :order="order"
                @success="success = true"
                @fail="failure = true"
              />

              <ExtensionPointList
                v-else-if="paymentMethodCode"
                category="orderPaymentPage"
                :condition-params="{ order: order, paymentTypeName: paymentMethodCode }"
                :order="order"
                :payment-type-name="paymentMethodCode"
                @success="success = true"
                @fail="failure = true"
              />
            </template>

            <template v-else>
              {{ $t("pages.account.order_payment.failure.title") }}
              <ContactAdministratorLink />.
            </template>
          </OrderPaymentMethod>
        </VcWidget>
        <!-- endregion Payment method -->

        <!-- Sidebar -->
        <template #sidebar>
          <OrderSummary :cart="order" />
        </template>
      </VcLayout>
    </template>
  </div>
</template>

<script setup lang="ts">
import { cloneDeep } from "lodash-es";
import { computed, ref, watch, watchEffect } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { useBreadcrumbs, usePageHead } from "@/core/composables";
import { useUserOrder } from "@/shared/account";
import { OrderSummary, SelectPaymentMethodModal } from "@/shared/checkout";
import { ContactAdministratorLink } from "@/shared/common";
import { useModal } from "@/shared/modal";
import { PaymentActionType, PaymentProcessingManual, PaymentProcessingRedirection, usePayment } from "@/shared/payment";
import type { MemberAddressType, OrderPaymentMethodType, PaymentInType } from "@/core/api/graphql/types";
import type { Optional } from "utility-types";
import AddOrUpdateAddressModal from "@/shared/account/components/add-or-update-address-modal.vue";
import OrderPaymentBillingAddress from "@/shared/account/components/order-payment-billing-address.vue";
import OrderPaymentMethod from "@/shared/account/components/order-payment-method.vue";
import OrderPaymentResult from "@/shared/account/components/order-payment-result.vue";
import PaymentProcessingAuthorizeNet from "@/shared/payment/components/payment-processing-authorize-net.vue";
import PaymentProcessingCyberSource from "@/shared/payment/components/payment-processing-cyber-source.vue";
import PaymentProcessingDatatrans from "@/shared/payment/components/payment-processing-datatrans.vue";

const props = defineProps<IProps>();

interface IProps {
  orderId: string;
}

const success = ref(false);
const failure = ref(false);
const refusedCard = ref<string>();
const changeAddressLoading = ref(false);
const changeMethodLoading = ref(false);

const { t } = useI18n();
const { loading, order, fetchShortOrder, fetchFullOrder, clearOrder, addOrUpdatePayment } = useUserOrder();
const { openModal, closeModal } = useModal();
const { selectedSavedCardId } = usePayment();
const router = useRouter();

usePageHead({
  title: computed(() => [
    t("pages.account.order_details.meta.title", [order.value?.number]),
    t("pages.account.order_payment.meta.title"),
  ]),
});

const breadcrumbs = useBreadcrumbs(() => [
  { title: t("common.links.account"), route: { name: "Account" } },
  { title: t("common.links.orders"), route: { name: "Orders" } },
  {
    title: t("pages.account.order_payment.processed_title", [order.value?.number]),
    route: { name: "OrderDetails", params: { orderId: props.orderId } },
  },
  { title: t("pages.account.order_payment.breadcrumb_title") },
]);

const isPaymentAvailable = computed(() => {
  return order.value?.availablePaymentMethods?.some((method) => {
    return method.code === payment.value?.paymentMethod?.code;
  });
});

const executed = computed<boolean>(() => success.value || failure.value);
const payment = computed<PaymentInType | undefined>(() => order.value?.inPayments?.[0]);
const paymentMethodType = computed<number | undefined>(() => payment.value?.paymentMethod?.paymentMethodType);
const paymentMethodCode = computed<string | undefined>(() => payment.value?.paymentMethod?.code);

function onCardPaymentFailed() {
  // Read before the failure view replaces the form, which clears the choice.
  refusedCard.value = selectedSavedCardId.value;
  failure.value = true;
}

function tryAgain() {
  const url = new URL(globalThis.location.href);
  url.search = "";
  if (refusedCard.value) {
    url.searchParams.set("card", refusedCard.value);
  }
  globalThis.history.replaceState({}, document.title, url.toString());
  location.reload();
}

function showEditAddressModal() {
  openModal({
    component: AddOrUpdateAddressModal,
    props: {
      address: payment.value?.billingAddress,
      async onResult(address: Optional<MemberAddressType, "isFavorite" | "isDefault" | "description">) {
        closeModal();
        changeAddressLoading.value = true;

        const billingAddress = cloneDeep(address);
        delete billingAddress.isFavorite;
        delete billingAddress.isDefault;
        delete billingAddress.description;

        await addOrUpdatePayment({
          orderId: props.orderId,
          payment: {
            id: payment.value!.id,
            billingAddress,
          },
        });

        changeAddressLoading.value = false;
      },
    },
  });
}

function showChangePaymentMethodModal(): void {
  openModal({
    component: SelectPaymentMethodModal,
    props: {
      currentMethodCode: payment.value?.gatewayCode,
      availableMethods: order.value?.availablePaymentMethods,
      async onResult(method: OrderPaymentMethodType) {
        if (payment.value?.gatewayCode === method.code) {
          return;
        }

        changeMethodLoading.value = true;

        await addOrUpdatePayment({
          orderId: props.orderId,
          payment: {
            id: payment.value!.id,
            paymentGatewayCode: method.code,
          },
        });

        changeMethodLoading.value = false;
      },
    },
  });
}

watch(success, async (value) => {
  if (value) {
    await fetchShortOrder({ id: props.orderId });
  }
});

watchEffect(async () => {
  if (props.orderId !== order.value?.id) {
    // The order is shared between pages: without this the payment form would open for the one viewed before.
    clearOrder();
    await fetchFullOrder({ id: props.orderId });
  } else if (order.value?.inPayments?.[0]?.isApproved) {
    // If the order is paid
    await router.replace({ name: "OrderDetails", params: { orderId: props.orderId } });
  }
});
</script>

<style lang="scss">
.order-payment {
  &__method {
    @apply mt-5;
  }
}
</style>
