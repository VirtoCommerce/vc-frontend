<template>
  <VcLineItems
    class="order-line-items"
    mobile-view="compact"
    readonly
    :items="preparedLineItems"
    :browser-target="browserTarget"
    with-image
    with-properties
    with-price
    with-total
    with-subtotal
    :subtotal-currency-code="subtotalCurrencyCode"
  >
    <template #titles>
      <div class="order-line-items__quantity-title">
        {{ $t("common.labels.quantity") }}
      </div>
    </template>

    <template #default="{ item }">
      <VcAddToCart
        hide-button
        :model-value="item.quantity"
        :name="item.id"
        :min-quantity="item.minQuantity"
        :max-quantity="item.maxQuantity"
        disabled
      />
    </template>

    <template #after-content="{ item }">
      <ConfigurationItems v-if="item.configurationItems?.length" :configuration-items="item.configurationItems" />
    </template>
  </VcLineItems>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useBrowserTarget } from "@/core/composables";
import { prepareLineItems } from "@/core/utilities";
import { ConfigurationItems } from "@/shared/common";
import type { LineItemType, OrderLineItemType } from "@/core/api/graphql/types";

interface IProps {
  items?: OrderLineItemType[] | LineItemType[];
  subtotalCurrencyCode?: string;
}

const props = withDefaults(defineProps<IProps>(), {
  items: () => [],
});

const { browserTarget } = useBrowserTarget();

const preparedLineItems = computed(() => prepareLineItems(props.items));
</script>

<style lang="scss">
.order-line-items {
  &__quantity-title {
    @apply text-center;
  }
}
</style>
