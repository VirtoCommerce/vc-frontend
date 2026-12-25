<template>
  <div v-if="order" class="order-details">
    <BackButtonInHeader v-if="isMobile" @click="$router.push({ name: 'Orders' })" />

    <VcBreadcrumbs :items="breadcrumbs" class="order-details__breadcrumbs" />

    <!-- Title block -->
    <div class="order-details__header">
      <VcTypography tag="h1">
        {{ $t("pages.account.order_details.title", [order?.number]) }}
      </VcTypography>

      <div class="order-details__actions">
        <VcButton variant="outline" prepend-icon="printer" @click="print()">
          {{ $t("common.buttons.print_order") }}
        </VcButton>

        <ExtensionPoint
          v-if="$canRenderExtensionPoint('orderDetails', EXTENSION_NAMES.orderDetails.actions, order)"
          :name="EXTENSION_NAMES.orderDetails.actions"
          category="orderDetails"
          :order="order"
        />

        <VcButton v-if="showReorderButton" :loading="loadingAddItemsToCart" @click="reorderItems">
          {{ $t("common.buttons.reorder_all") }}
        </VcButton>
      </div>
    </div>

    <VcLayout sidebar-position="right" sticky>
      <VcWidget id="line-items-widget" size="lg" class="order-details__line-items">
        <!-- Items grouped by Vendor -->
        <div v-if="$cfg.line_items_group_by_vendor_enabled" class="order-details__groups">
          <template v-for="(group, vendorId) in orderItemsGroupedByVendor" :key="vendorId">
            <div v-if="group.items.length" class="order-details__group">
              <!-- Vendor -->
              <VendorHeading :vendor="group.vendor" />

              <OrderLineItems :items="group.items" />
            </div>
          </template>
        </div>

        <!-- Items not grouped by Vendor -->
        <OrderLineItems v-else :items="mainCurrencyOrderItems" />

        <!-- Items in other currencies (always flat, never grouped by vendor) -->
        <template v-for="group in otherCurrencyOrderItemGroups" :key="group.currencyCode">
          <div v-if="group.items.length" class="order-details__currency-group">
            <h4 class="order-details__currency-title">
              {{ $t("common.labels.products_in_currency", { currency: group.currencyCode }) }}
            </h4>

            <OrderLineItems :items="group.items" :subtotal-currency-code="group.currencyCode" />
          </div>
        </template>
      </VcWidget>

      <AcceptedGifts v-if="giftItems.length" :items="giftItems" class="order-details__gifts" />

      <OrderCommentSection v-if="order.comment" :comment="order.comment" readonly class="order-details__comment" />

      <template #sidebar>
        <!-- Order Data Widget -->
        <VcWidget id="order-data-widget" :title="$t('common.titles.order_data')" class="order-details__data">
          <OrderData :order="order" />
        </VcWidget>

        <div class="order-details__widgets">
          <!-- Order summary -->
          <OrderSummary :cart="order" :no-shipping="allItemsAreDigital" class="order-details__summary">
            <template #footer>
              <VcButton
                v-if="showPaymentButton"
                class="order-details__pay-button"
                full-width
                @click="$router.push({ name: 'OrderPayment', params: { orderId } })"
              >
                {{ $t("common.buttons.pay_now") }}
              </VcButton>
            </template>
          </OrderSummary>

          <!-- Billing Address Widget -->
          <VcWidget v-if="billingAddress" :title="$t('common.titles.billing_address')">
            <AddressInfo :address="billingAddress" class="order-details__address" />
          </VcWidget>

          <!-- Shipping Method Card -->
          <VcWidget v-if="!allItemsAreDigital && shipment" :title="$t('common.titles.shipping_method')">
            <OrderMethodInfo :name="shipmentMethodName" :logo-url="shipment.shippingMethod?.logoUrl">
              ({{ shipment.price?.formattedAmount }})
            </OrderMethodInfo>
          </VcWidget>

          <!-- Shipping Address Card -->
          <VcWidget v-if="!allItemsAreDigital && deliveryAddress" :title="shipToTitle">
            <AddressInfo :address="deliveryAddress" class="order-details__address">
              <template v-if="shipmentType === 'pick_up' && pickupLocation" #actions>
                <div class="order-details__pickup-actions">
                  <VcButton size="xs" prepend-icon="information-circle" variant="outline" @click="openInfo">
                    {{ $t("pages.account.order_details.bopis.point_info") }}
                  </VcButton>
                </div>
              </template>
            </AddressInfo>
          </VcWidget>

          <!-- Payment Method section -->
          <VcWidget v-if="payment?.paymentMethod" :title="$t('common.titles.payment_method')">
            <OrderMethodInfo :name="paymentMethodName" :logo-url="payment.paymentMethod.logoUrl" />
          </VcWidget>
        </div>
      </template>
    </VcLayout>
  </div>

  <VcLoaderOverlay v-else no-bg />
</template>

<script setup lang="ts">
import { breakpointsTailwind, useBreakpoints } from "@vueuse/core";
import { computed, ref, watchEffect } from "vue";
import { useI18n } from "vue-i18n";
import { useBreadcrumbs, usePageHead } from "@/core/composables";
import { useUserOrder, OrderLineItems } from "@/shared/account";
import { getItemsForAddBulkItemsToCartResultsModal, useShortCart } from "@/shared/cart";
import { AcceptedGifts, OrderCommentSection, OrderSummary } from "@/shared/checkout";
import { BOPIS_CODE } from "@/shared/checkout/composables/useBopis.ts";
import { AddressInfo } from "@/shared/common";
import { EXTENSION_NAMES } from "@/shared/common/constants/extensionPointsNames";
import { BackButtonInHeader } from "@/shared/layout";
import { useModal } from "@/shared/modal";
import OrderData from "@/shared/account/components/order-data.vue";
import OrderMethodInfo from "@/shared/account/components/order-method-info.vue";
import AddBulkItemsToCartResultsModal from "@/shared/cart/components/add-bulk-items-to-cart-results-modal.vue";
import AddressInfoModal from "@/shared/common/components/address-info-modal.vue";
import VendorHeading from "@/shared/common/components/vendor-heading.vue";

type ShipmentType = "delivery" | "pick_up";

interface IProps {
  orderId: string;
}

const props = defineProps<IProps>();

const breakpoints = useBreakpoints(breakpointsTailwind);
const {
  order,
  giftItems,
  mainCurrencyOrderItems,
  otherCurrencyOrderItemGroups,
  orderItemsGroupedByVendor,
  deliveryAddress,
  pickupLocation,
  billingAddress,
  shipment,
  payment,
  allItemsAreDigital,
  fetchFullOrder,
  clearOrder,
} = useUserOrder();
const { cart, addItemsToCart } = useShortCart();
const { openModal, closeModal } = useModal();
const { t } = useI18n();

const shipmentType = computed<ShipmentType>(() => {
  return shipment.value?.shipmentMethodCode === BOPIS_CODE ? "pick_up" : "delivery";
});

usePageHead({
  title: computed(() => t("pages.account.order_details.meta.title", [order.value?.number])),
});

const breadcrumbs = useBreadcrumbs(() => [
  { title: t("common.links.account"), route: { name: "Account" } },
  { title: t("common.links.orders"), route: { name: "Orders" } },
  { title: t("pages.account.order_details.title", [order.value?.number]) },
]);

const isMobile = breakpoints.smaller("lg");

const loadingAddItemsToCart = ref(false);

const showPaymentButton = computed<boolean>(
  () => !!order.value && (order.value.status === "New" || order.value.status === "Payment required"),
);
const showReorderButton = computed<boolean>(() => !!order.value && order.value.status === "Completed");

const shipmentMethodName = computed<string>(() =>
  t(`common.methods.delivery_by_id.${shipment.value?.shipmentMethodCode}_${shipment.value?.shipmentMethodOption}`),
);
const paymentMethodName = computed(() => payment.value?.paymentMethod?.name);

const shipToTitle = computed(() => {
  return shipmentType.value === "delivery"
    ? t("common.titles.shipping_address")
    : t("pages.account.order_details.bopis.pickup_address");
});

function openInfo() {
  openModal({
    component: AddressInfoModal,
    props: {
      link: coordsToGoogleMapsLink(pickupLocation.value?.geoLocation),
      pickupLocation: pickupLocation,
      onClose: closeModal,
    },
  });
}

function coordsToGoogleMapsLink(geoLocation?: string) {
  if (!geoLocation || !/^-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?$/.test(geoLocation)) {
    return;
  }

  return `https://www.google.com/maps?q=${geoLocation}`;
}

async function reorderItems() {
  const items = order.value!.items.filter((item) => !item.isGift);

  loadingAddItemsToCart.value = true;

  await addItemsToCart(items.map(({ productId, quantity }) => ({ productId, quantity })));

  openModal({
    component: AddBulkItemsToCartResultsModal,
    props: {
      items: getItemsForAddBulkItemsToCartResultsModal(items, cart.value!),
      listName: t("pages.account.order_details.title", [order.value?.number]),
    },
  });

  loadingAddItemsToCart.value = false;
}

function print() {
  window.print();
}

watchEffect(() => {
  clearOrder();
  void fetchFullOrder({ id: props.orderId });
});
</script>

<style lang="scss">
.order-details {
  &__breadcrumbs {
    @apply hidden;

    @media (width >= theme("screens.lg")) {
      @apply block;
    }
  }

  &__header {
    @apply flex flex-col gap-2.5;

    @media (width >= theme("screens.lg")) {
      @apply flex-row justify-between;
    }
  }

  &__actions {
    @apply flex flex-wrap gap-3;

    @media print {
      @apply hidden;
    }
  }

  &__line-items {
    @media print {
      @apply break-inside-auto;
    }
  }

  &__groups {
    @apply space-y-5;

    @media (width >= theme("screens.md")) {
      @apply space-y-7;
    }
  }

  &__group {
    @apply space-y-3;
  }

  &__currency-group {
    @apply mt-5 space-y-3;
  }

  &__currency-title {
    @apply text-lg font-black;
  }

  &__gifts,
  &__comment {
    @apply mt-5;
  }

  &__data {
    @apply order-first mb-5;
  }

  &__widgets {
    @apply space-y-5;
  }

  &__summary {
    @apply order-last;

    @media print {
      @apply order-none break-after-page;
    }
  }

  &__pay-button {
    @apply mt-4;
  }

  &__address {
    @apply text-base;
  }

  &__pickup-actions {
    @apply flex items-center justify-between gap-2.5 pt-1;
  }
}
</style>

<style scoped lang="scss">
@media print {
  #order-data-widget,
  #line-items-widget {
    :deep(.vc-widget__header-container) {
      @apply hidden;
    }
  }
}
</style>
