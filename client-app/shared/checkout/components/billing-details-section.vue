<template>
  <VcWidget
    :title="$t('shared.checkout.billing_details_section.title')"
    prepend-icon="cash"
    class="mt-5"
    size="lg"
    data-test-id="payment-details-section"
  >
    <div class="flex flex-col gap-6 lg:flex-row lg:gap-8">
      <div :id="CHECKOUT_FIELD_ELEMENT_IDS.billingAddress" class="lg:w-3/5">
        <VcLabel required>
          {{ $t("shared.checkout.billing_details_section.labels.billing_address") }}
        </VcLabel>

        <div :class="['grow divide-y rounded-[--vc-radius] border', { 'cursor-not-allowed bg-neutral-50': disabled }]">
          <VcCheckbox
            v-if="!allItemsAreDigital && !isShippingMethodBopis"
            v-model="billingAddressEqualsShipping"
            :disabled="disabled"
            name="billingAddressEqualsShipping"
            data-test-id="billing-address-equals-shipping-checkbox"
            class="p-3"
          >
            {{ $t("shared.checkout.billing_details_section.labels.same_as_shipping_address") }}
          </VcCheckbox>

          <AddressSelection
            :placeholder="
              !allItemsAreDigital && !isShippingMethodBopis && billingAddressEqualsShipping
                ? $t('shared.checkout.shipping_details_section.links.select_address')
                : $t('shared.checkout.billing_details_section.links.select_address')
            "
            :address="billingAddress"
            :disabled="disabled"
            :readonly="!allItemsAreDigital && !isShippingMethodBopis && billingAddressEqualsShipping"
            class="min-h-18 px-3 py-1.5"
            @change="onBillingAddressChange"
          />
        </div>
      </div>

      <div class="space-y-3 lg:w-2/5">
        <div :id="CHECKOUT_FIELD_ELEMENT_IDS.paymentMethod">
          <VcSelect
            :model-value="paymentMethod"
            :label="$t('shared.checkout.billing_details_section.labels.payment_method')"
            :items="availablePaymentMethods"
            :disabled="disabled"
            size="auto"
            required
            test-id-dropdown="payment-method-selector"
            @change="onPaymentMethodChange"
          >
            <template #placeholder>
              <div class="flex items-center gap-3 p-3 text-sm">
                <VcImage class="size-12 rounded bg-neutral-100" src="select-payment.svg" alt="" />

                {{ $t("common.placeholders.select_payment_method") }}
              </div>
            </template>

            <template #selected="{ item }">
              <div class="flex items-center gap-3 p-3 text-sm" :data-selected-payment-method-id="item.code">
                <VcImage class="size-12 rounded" :src="item.logoUrl" alt="" />

                {{ item.name }}
              </div>
            </template>

            <template #item="{ item }">
              <VcImage class="size-12 rounded" :src="item.logoUrl" alt="" />

              <span :data-payment-method-id="item.code">{{ item.name }}</span>
            </template>
          </VcSelect>
        </div>

        <transition name="slide-fade-top" mode="in-out">
          <VcInput
            v-if="isPurchaseOrderNumberEnabled"
            v-model.trim="purchaseOrderNumber"
            :placeholder="$t('common.placeholders.purchase_order_number')"
            :disabled="disabled"
            name="purchaseOrderNumber"
          />
        </transition>
      </div>
    </div>
  </VcWidget>

  <VcWidget
    v-if="paymentCardVisible"
    :title="$t('shared.checkout.billing_details_section.payment_card')"
    prepend-icon="cash"
    size="lg"
    class="mt-5"
  >
    <Payment
      :id="CHECKOUT_FIELD_ELEMENT_IDS.paymentCard"
      hide-payment-button
      :cart="cart"
      :payment="currentPaymentMethod!"
    />
  </VcWidget>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useUser } from "@/shared/account";
import { useFullCart } from "@/shared/cart";
import { useCheckout } from "@/shared/checkout/composables/useCheckout";
import { CHECKOUT_FIELD_ELEMENT_IDS } from "@/shared/checkout/composables/useCheckoutChecklist";
import { AddressSelection } from "@/shared/common";
import { BOPIS_CODE } from "../composables/useBopis";
import type { CartType, PaymentMethodType } from "@/core/api/graphql/types";
import Payment from "@/shared/payment/components/payment.vue";

interface IProps {
  disabled?: boolean;
  cart?: CartType;
}

const props = defineProps<IProps>();

const { allItemsAreDigital, availablePaymentMethods, availableShippingMethods } = useFullCart();
const { isAuthenticated } = useUser();

const isShippingMethodBopis = computed(() => {
  return (
    shipmentMethod.value?.code === BOPIS_CODE ||
    (availableShippingMethods.value.length === 1 && availableShippingMethods.value[0].code === BOPIS_CODE)
  );
});

const currentPaymentMethod = computed(() => {
  const cart = props.cart;
  return cart && cart.payments && cart.payments.length > 0 ? cart.payments[0] : null;
});

const paymentCardVisible = computed(() => {
  return isAuthenticated.value && props.cart && canPayFromCart.value && currentPaymentMethod.value;
});

const {
  billingAddressEqualsShipping,
  billingAddress,
  paymentMethod,
  canPayFromCart,
  shipmentMethod,
  onBillingAddressChange,
  setPaymentMethod,
  isPurchaseOrderNumberEnabled,
  purchaseOrderNumber,
} = useCheckout();

function onPaymentMethodChange(value?: PaymentMethodType): void {
  if (!value) {
    return;
  }

  void setPaymentMethod(value);
}
</script>
