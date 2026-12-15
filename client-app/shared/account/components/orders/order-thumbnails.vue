<template>
  <div class="order-thumbnails" aria-hidden="true">
    <span v-for="(item, index) in shownItems" :key="item.id" class="order-thumbnails__item">
      <VcImage class="order-thumbnails__image" :src="item.imageUrl" size-suffix="sm" alt="" lazy />

      <VcBadge
        v-if="hiddenCount && index === shownItems.length - 1"
        class="order-thumbnails__more"
        color="neutral"
        variant="surface"
        size="sm"
        rounded
      >
        +{{ hiddenCount }}
      </VcBadge>
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { OrderLineItemType } from "@/core/api/graphql/types";

interface IProps {
  items: OrderLineItemType[];
}

const props = defineProps<IProps>();

const MAX_THUMBNAILS = 3;

// With more lines than fit, the last place goes to the "+N" counter on top of the previous photo.
const shownItems = computed(() =>
  props.items.length > MAX_THUMBNAILS ? props.items.slice(0, MAX_THUMBNAILS - 1) : props.items,
);

const hiddenCount = computed(() => props.items.length - shownItems.value.length);
</script>

<style lang="scss">
.order-thumbnails {
  @apply flex gap-1.5;

  &__item {
    @apply relative flex size-12 shrink-0 items-center justify-center rounded-[--vc-radius] border border-neutral-200 bg-additional-50 p-0.5;

    --vc-image-object-fit: contain;
  }

  &__image {
    @apply size-full rounded-[inherit];
  }

  &__more {
    @apply absolute -bottom-1.5 -end-1.5;
  }
}
</style>
