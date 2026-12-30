<template>
  <VcLayout class="review" sidebar-position="right" sticky>
    <VcWidget
      id="line-items-widget"
      :title="$t('common.titles.review_order')"
      prepend-icon="clipboard-list"
      size="lg"
      class="review__items"
    >
      <!-- Items grouped by Vendor -->
      <div v-if="$cfg.line_items_group_by_vendor_enabled" class="review__vendors">
        <template v-for="(group, vendorId) in selectedLineItemsGroupedByVendor" :key="vendorId">
          <div v-if="group.items.length" class="review__vendor">
            <!-- Vendor -->
            <VendorHeading :vendor="group.vendor" />

            <OrderLineItems :items="group.items" />
          </div>
        </template>
      </div>

      <!-- Items not grouped by Vendor -->
      <OrderLineItems v-else :items="selectedLineItems" />

      <div class="review__details">
        <!-- Shipping details -->
        <div v-if="!allItemsAreDigital" class="review__section">
          <div class="review__address">
            <VcLabel>
              {{ $t("shared.checkout.shipping_details_section.labels.shipping_address") }}
            </VcLabel>

            <div class="review__address-box">
              <AddressSelection :address="shipment?.deliveryAddress" class="review__address-selection" readonly />
            </div>
          </div>

          <VcSelect
            :model-value="shippingMethodId"
            :label="$t('shared.checkout.shipping_details_section.labels.shipping_method')"
            :items="availableShippingMethods"
            value-field="id"
            size="auto"
            class="review__shipping-method"
            readonly
          >
            <template #selected="{ item }">
              <div class="review__method">
                <VcImage class="review__method-logo" :src="item.logoUrl" />

                {{ $t(`common.methods.delivery_by_id.${item.id}`) }}
              </div>
            </template>
          </VcSelect>
        </div>

        <!-- Payment details -->
        <div class="review__section review__section--payment">
          <div class="review__address">
            <VcLabel>
              {{ $t("shared.checkout.billing_details_section.labels.billing_address") }}
            </VcLabel>

            <div class="review__address-box">
              <AddressSelection :address="billingAddress" class="review__address-selection" readonly />
            </div>
          </div>

          <div class="review__payment-method">
            <VcSelect
              :model-value="payment?.paymentGatewayCode"
              :label="$t('shared.checkout.billing_details_section.labels.payment_method')"
              :items="availablePaymentMethods"
              value-field="code"
              size="auto"
              readonly
            >
              <template #selected="{ item }">
                <div class="review__method">
                  <VcImage class="review__method-logo" :src="item.logoUrl" />

                  {{ item.name }}
                </div>
              </template>
            </VcSelect>

            <VcInput
              v-if="isPurchaseOrderNumberEnabled && purchaseOrderNumber"
              :model-value="purchaseOrderNumber"
              name="purchaseOrderNumber"
              readonly
            />
          </div>
        </div>
      </div>
    </VcWidget>

    <AcceptedGifts v-if="cart?.gifts?.length" :items="cart.gifts" class="review__gifts" />

    <OrderCommentSection v-if="comment" :comment="comment" readonly class="review__comment" />

    <template #sidebar>
      <OrderSummary :cart="cart!" :selected-items="selectedLineItems" :no-shipping="allItemsAreDigital" footnote>
        <template #footer>
          <!-- Promotion code -->
          <transition name="slide-fade-top" mode="in-out" appear>
            <VcActionInput
              v-if="appliedCouponCode"
              :model-value="appliedCouponCode"
              :label="$t('common.labels.promotion_code')"
              class="review__coupon"
              disabled
              readonly
            />
          </transition>

          <PlaceOrder data-test-id="place-order-button" class="review__place-order" />

          <transition name="slide-fade-top" mode="out-in" appear>
            <VcAlert
              v-show="hasValidationErrors"
              color="warning"
              size="sm"
              variant="solid-light"
              class="review__validation-alert"
              icon
            >
              {{ $t("common.messages.something_went_wrong") }}
            </VcAlert>
          </transition>

          <LoyaltyValidationAlert class="review__loyalty-alert" />
        </template>
      </OrderSummary>

      <!-- Order actions -->
      <VcWidget :title="$t('common.titles.other_actions')" class="review__actions">
        <VcButton full-width variant="outline" prepend-icon="printer" @click="print()">
          {{ $t("common.buttons.print_order") }}
        </VcButton>
      </VcWidget>
    </template>
  </VcLayout>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { OrderLineItems } from "@/shared/account";
import { useCoupon, useFullCart } from "@/shared/cart";
import { AcceptedGifts, OrderCommentSection, OrderSummary, PlaceOrder, useCheckout } from "@/shared/checkout";
import { AddressSelection, VendorHeading } from "@/shared/common";
import LoyaltyValidationAlert from "@/shared/cart/components/loyalty-validation-alert.vue";

const {
  cart,
  shipment,
  payment,
  selectedLineItems,
  selectedLineItemsGroupedByVendor,
  availableShippingMethods,
  availablePaymentMethods,
  hasValidationErrors,
  allItemsAreDigital,
} = useFullCart();
const { comment, billingAddress, purchaseOrderNumber, isPurchaseOrderNumberEnabled } = useCheckout();
const { appliedCouponCode } = useCoupon();

const shippingMethodId = computed(
  () => shipment.value?.shipmentMethodCode + "_" + shipment.value?.shipmentMethodOption,
);

function print() {
  window.print();
}
</script>

<style lang="scss">
.review {
  &__items {
    @media print {
      @apply break-inside-auto;
    }
  }

  &__vendors {
    @apply space-y-5;

    @media (width >= theme("screens.md")) {
      @apply space-y-7;
    }
  }

  &__vendor {
    @apply space-y-3;
  }

  &__details {
    @apply divide-y;

    @media (width >= theme("screens.lg")) {
      @apply divide-y-0;
    }

    @media print {
      @apply divide-y-0;
    }
  }

  &__section {
    @apply mt-6 flex flex-col gap-6;

    @media (width >= theme("screens.md")) {
      @apply mt-8;
    }

    @media (width >= theme("screens.lg")) {
      @apply flex-row gap-8;
    }

    &--payment {
      @apply mb-2 pt-5;

      @media (width >= theme("screens.lg")) {
        @apply pt-0;
      }
    }
  }

  &__address {
    @media (width >= theme("screens.lg")) {
      @apply w-3/5;
    }

    @media print {
      @apply break-inside-avoid;
    }
  }

  &__address-box {
    @apply grow rounded border;

    @media print {
      @apply border-none;
    }
  }

  &__address-selection {
    @apply min-h-[4.625rem] px-3 py-1.5;

    @media print {
      @apply min-h-0 px-0;
    }
  }

  &__shipping-method {
    @media (width >= theme("screens.lg")) {
      @apply w-2/5;
    }
  }

  &__method {
    @apply flex items-center gap-3 p-3 text-sm;

    @media print {
      @apply px-0 py-1.5;
    }
  }

  &__method-logo {
    @apply size-12 rounded-sm;

    @media print {
      @apply hidden;
    }
  }

  &__payment-method {
    @apply space-y-3;

    @media (width >= theme("screens.lg")) {
      @apply w-2/5;
    }
  }

  &__gifts,
  &__comment {
    @apply mt-5;
  }

  &__coupon,
  &__place-order,
  &__validation-alert,
  &__loyalty-alert {
    @apply mt-4;
  }

  &__actions {
    @apply mt-5;

    @media print {
      @apply hidden;
    }
  }
}
</style>

<style scoped lang="scss">
@media print {
  #line-items-widget {
    :deep(.vc-widget__header-container) {
      @apply hidden;
    }
  }
}
</style>
