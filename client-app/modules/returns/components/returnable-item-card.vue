<template>
  <VcItemCard class="returnable-item-card" :description="toCSV([item.sku, item.measureUnit], ' · ')" :meta="meta">
    <template #prepend>
      <OrderLinePhoto v-if="item.imageUrl" class="returnable-item-card__photo" :src="item.imageUrl" />
    </template>

    <!-- Not the card's `disabled`: it would dim the reason too, and the buyer has to read it. -->
    <template #title>
      <span
        class="returnable-item-card__title"
        :class="{ 'returnable-item-card__title--muted': !item.isReturnable }"
        data-test-id="returnable-item-title"
      >
        {{ item.name }}
      </span>
    </template>

    <template #default>
      <div v-if="item.ineligibilityReason" class="returnable-item-card__reason">
        {{ codeText("ineligibility", item.ineligibilityReason) }}
      </div>

      <div v-if="item.isReturnable" class="returnable-item-card__quantity">
        <span>{{ $t("returns.select_items.columns.quantity") }}</span>

        <ReturnQuantityInput
          :model-value="quantity"
          :max="item.returnableQuantity"
          :label="$t('returns.select_items.quantity_for', { name: item.name })"
          @update:model-value="$emit('update:quantity', $event)"
        />
      </div>
    </template>
  </VcItemCard>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { toCSV } from "@/core/utilities";
import { useReturnErrors } from "@/modules/returns/composables/useReturnErrors";
import type { ReturnableItemType } from "@/modules/returns/api/graphql/types";
import ReturnQuantityInput from "@/modules/returns/components/return-quantity-input.vue";
import OrderLinePhoto from "@/shared/account/components/orders/order-line-photo.vue";

interface IProps {
  item: ReturnableItemType;
  quantity: number;
}

interface IEmits {
  (event: "update:quantity", value: number): void;
}

defineEmits<IEmits>();

const props = defineProps<IProps>();

const { t, n } = useI18n();
const { codeText } = useReturnErrors();

const meta = computed<VcItemCardMetaType[]>(() => [
  { icon: "package", text: t("returns.select_items.ordered_count", { count: n(props.item.orderedQuantity) }) },
  { icon: "undo-2", text: t("returns.select_items.returnable_count", { count: n(props.item.returnableQuantity) }) },
]);
</script>

<style lang="scss">
.returnable-item-card {
  &__photo {
    @apply size-10;
  }

  &__title {
    @apply font-bold;

    &--muted {
      @apply text-neutral-600;
    }
  }

  &__reason {
    @apply text-warning-700;
  }

  &__quantity {
    @apply mt-2 flex items-center justify-between gap-3;
  }
}
</style>
