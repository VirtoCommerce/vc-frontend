<template>
  <section class="purchased-products-selection" :aria-label="text">
    <div class="purchased-products-selection__summary" aria-live="polite">
      <span class="purchased-products-selection__text">{{ text }}</span>

      <VcPriceDisplay v-if="total" class="purchased-products-selection__total" :value="total" />
    </div>

    <div class="purchased-products-selection__actions">
      <VcButton size="sm" color="secondary" variant="ghost" :disabled="loading" @click="emit('clear')">
        {{ $t("pages.account.orders.by_item.clear_selection") }}
      </VcButton>

      <VcButton
        size="sm"
        prepend-icon="cart"
        :loading="loading"
        data-test-id="purchased-products-add-selected-button"
        @click="emit('add')"
      >
        {{ $t("pages.account.orders.reorder.add_items", { n: $n(count) }, count) }}
      </VcButton>
    </div>
  </section>
</template>

<script setup lang="ts">
interface IEmits {
  (event: "clear"): void;
  (event: "add"): void;
}

interface IProps {
  text: string;
  count: number;
  total?: VcMoneyType;
  loading?: boolean;
}

const emit = defineEmits<IEmits>();

defineProps<IProps>();
</script>

<style lang="scss">
.purchased-products-selection {
  @apply sticky bottom-4 z-10 mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[--vc-radius] border border-neutral-200 bg-additional-50 px-4 py-3 shadow-lg;

  &__summary {
    @apply flex flex-wrap items-center gap-x-4 gap-y-2;
  }

  &__text {
    @apply text-sm font-bold;
  }

  &__total {
    @apply text-base font-bold;
  }

  &__actions {
    @apply ms-auto flex items-center gap-2;
  }
}
</style>
