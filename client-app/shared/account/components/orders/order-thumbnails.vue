<template>
  <div class="order-thumbnails" aria-hidden="true">
    <OrderLinePhoto v-for="item in shownItems" :key="item.id" class="order-thumbnails__item" :src="item.imageUrl">
      <VcBadge
        v-if="hiddenCount && item.id === lastShownId"
        class="order-thumbnails__more"
        color="neutral"
        variant="surface"
        size="sm"
        rounded
      >
        +{{ $n(hiddenCount) }}
      </VcBadge>
    </OrderLinePhoto>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import OrderLinePhoto from "./order-line-photo.vue";
import type { OrderLineItemType } from "@/core/api/graphql/types";

interface IProps {
  items: OrderLineItemType[];
}

const props = defineProps<IProps>();

const MAX_THUMBNAILS = 3;

// Lines beyond the shown photos are counted by the "+N" badge on the last one.
const shownItems = computed(() => props.items.slice(0, MAX_THUMBNAILS));

const hiddenCount = computed(() => props.items.length - shownItems.value.length);
const lastShownId = computed(() => shownItems.value.at(-1)?.id);
</script>

<style lang="scss">
.order-thumbnails {
  @apply flex gap-1.5;

  &__item {
    @apply size-12;
  }

  &__more {
    @apply absolute -bottom-1.5 -end-1.5;
  }
}
</style>
