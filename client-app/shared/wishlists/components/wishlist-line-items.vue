<template>
  <VcLineItems
    class="wishlist-line-items"
    mobile-view="compact"
    :items="items"
    :removable="editable"
    with-image
    with-properties
    with-price
    @remove:items="$emit('remove:items', $event)"
  >
    <template #default />

    <template #titles>
      <div :style="{ width: itemDefaultSlotWidth }" />
    </template>

    <template #line-items>
      <VcLineItem
        v-for="item in items"
        :key="item.id"
        :image-url="item.imageUrl"
        :name="item.name"
        :route="navigatable ? item.route : undefined"
        :properties="rowProperties[item.id]"
        :list-price="item.listPrice"
        :actual-price="item.actualPrice"
        :total="item.extendedPrice"
        :disabled="pendingItems[item.id]"
        :deleted="item.deleted"
        :browser-target="browserTarget"
        :removable="editable"
        :data-product-sku="item.sku"
        with-image
        with-properties
        with-price
        show-placed-price
        @remove="() => removeSingleItem(item.id)"
        @link-click="$emit('linkClick', item.product)"
      >
        <template #eyebrow>
          <ProductEyebrow v-if="item.product" :product="item.product" />
        </template>

        <template v-if="hasControl(item)" #default>
          <div ref="itemDefaultSlot" class="wishlist-line-items__control" :style="{ width: itemDefaultSlotWidth }">
            <VcProductButton
              v-if="item.isConfigurable"
              no-wrap
              :to="navigatable ? item.route : undefined"
              :button-text="$t('pages.catalog.customize_button')"
              icon="cube-transparent"
              :target="browserTarget"
            />

            <VcProductButton
              v-else-if="item.hasVariations"
              :to="navigatable ? item.route : undefined"
              :target="browserTarget"
              :button-text="$t('pages.catalog.variations_button', getVariationsCount(item))"
            />

            <VcAddToCart
              v-else
              class="wishlist-line-items__add-to-cart"
              :model-value="item.quantity"
              :min-quantity="item.minQuantity"
              :max-quantity="item.maxQuantity"
              :pack-size="item.packSize"
              :available-quantity="item.inStockQuantity"
              :count-in-cart="item.countInCart"
              :disabled="addToCartDisabled(item) || pendingItems[item.id]"
              :is-active="item.availabilityData?.isActive"
              :is-available="item.availabilityData?.isAvailable"
              :is-buyable="item.availabilityData?.isBuyable"
              :is-in-stock="item.availabilityData?.isInStock"
              :loading="pendingItems[item.id]"
              :message="
                !item.availabilityData?.isAvailable || !item.availabilityData?.isBuyable
                  ? $t('validation_error.CART_PRODUCT_UNAVAILABLE')
                  : undefined
              "
              data-test-id="add-to-cart-component"
              @update:model-value="changeItemQuantity(item, $event)"
              @update:cart-item-quantity="changeCartItemQuantity(item, $event)"
              @update:validation="setValidationStatus(item, $event)"
            />
          </div>
        </template>

        <template v-if="hasControl(item) && !item.isConfigurable && !item.hasVariations" #status>
          <InStock
            show-low-stock
            :is-in-stock="item.availabilityData?.isInStock"
            :is-available="!item.deleted"
            :quantity="item.availabilityData?.availableQuantity"
            :is-digital="item.productType === ProductType.Digital"
          />

          <CountInCart :product-id="item.productId" />
        </template>

        <template #after>
          <VcAlert v-if="item.deleted" color="danger" size="sm" variant="outline-dark" icon>
            {{ $t("validation_error.CART_PRODUCT_UNAVAILABLE") }}
          </VcAlert>

          <div v-if="(editable || addableToCart) && validationErrors.length" class="wishlist-line-items__errors">
            <template v-for="(validationError, index) in validationErrors" :key="index">
              <VcAlert
                v-if="validationError.objectId === item.id && !!validationError.errorMessage"
                color="danger"
                size="sm"
                variant="outline-dark"
                icon
              >
                {{ validationError.errorMessage }}
              </VcAlert>
            </template>
          </div>
        </template>
      </VcLineItem>
    </template>
  </VcLineItems>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useBrowserTarget } from "@/core/composables";
import { ProductType } from "@/core/enums";
import { useProductMaker } from "@/shared/catalog/composables/useProductMaker";
import { getVariationsCount } from "@/shared/catalog/utilities/variations";
import type { Product, ValidationErrorType } from "@/core/api/graphql/types";
import type { PreparedLineItemType } from "@/core/types";
import CountInCart from "@/shared/catalog/components/count-in-cart.vue";
import InStock from "@/shared/catalog/components/in-stock.vue";
import ProductEyebrow from "@/shared/catalog/components/product-eyebrow.vue";

interface IEmits {
  (event: "update:cartItem", item: PreparedLineItemType, quantity: number): void;
  (event: "update:listItem", item: PreparedLineItemType, quantity: number): void;
  (event: "remove:items", value: string[]): void;
  (event: "linkClick", item: Product | undefined): void;
}

interface IProps {
  items: PreparedLineItemType[];
  pendingItems?: Record<string, boolean>;
  editable?: boolean;
  // Lets a read-only shared list stay shoppable: the add-to-cart control without list editing (VCST-5332).
  addableToCart?: boolean;
  navigatable?: boolean;
}

const emit = defineEmits<IEmits>();
const props = withDefaults(defineProps<IProps>(), {
  pendingItems: () => ({}),
  editable: true,
  addableToCart: false,
  navigatable: true,
});

const { browserTarget } = useBrowserTarget();
const { getLineItemPropertiesWithoutMaker } = useProductMaker();

const validationErrors = ref<ValidationErrorType[]>([]);
const itemDefaultSlot = ref<HTMLElement[] | null>(null);
const itemDefaultSlotWidth = computed<string>(() => {
  const maxSlotWidth = Math.max(...(itemDefaultSlot.value?.map((el) => el.clientWidth) || [0]));
  return maxSlotWidth ? `${maxSlotWidth}px` : "";
});

const rowProperties = computed(() =>
  Object.fromEntries(props.items.map((item) => [item.id, getLineItemPropertiesWithoutMaker(item.product)])),
);

function hasControl(item: PreparedLineItemType): boolean {
  return (props.editable || props.addableToCart) && !item.deleted;
}

function addToCartDisabled(item: PreparedLineItemType) {
  if (item.actualPrice?.amount === 0 || item.listPrice?.amount === 0) {
    return true;
  }
  return (
    item.productType === ProductType.Physical &&
    (!item.availabilityData?.isAvailable || !item.availabilityData?.isInStock)
  );
}

function changeCartItemQuantity(item: PreparedLineItemType, quantity: number): void {
  emit("update:cartItem", item, quantity);
}

function changeItemQuantity(item: PreparedLineItemType, quantity: number): void {
  emit("update:listItem", item, quantity);
}

function removeSingleItem(itemId: string) {
  emit("remove:items", [itemId]);
}

function setValidationStatus(
  item: PreparedLineItemType,
  status: { isValid: true } | { isValid: false; errorMessage: string },
): void {
  if (!item.availabilityData?.isInStock) {
    return;
  }

  const existingValidationError = validationErrors.value.find((error) => error.objectId === item.id);

  if (!existingValidationError && !status.isValid) {
    validationErrors.value.push({
      objectId: item.id,
      errorMessage: status.errorMessage,
    });
    return;
  }

  if (existingValidationError && !status.isValid) {
    existingValidationError.errorMessage = status.errorMessage;
    return;
  }

  if (existingValidationError && status.isValid) {
    validationErrors.value = validationErrors.value.filter((error) => error.objectId !== item.id);
  }
}
</script>

<style lang="scss">
.wishlist-line-items {
  // Not re-measured on resize: caps a width taken on a wider screen, e.g. the same phone in landscape.
  &__control {
    @apply max-w-full;
  }

  &__add-to-cart {
    @apply w-full;
  }

  &__errors {
    @apply flex flex-col gap-1;
  }
}
</style>
