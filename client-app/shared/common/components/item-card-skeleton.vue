<template>
  <VcItemCard v-for="row in rows" :key="row" class="item-card-skeleton">
    <template #title>
      <div class="item-card-skeleton__title" data-test-id="item-card-skeleton-title">&nbsp;</div>
    </template>

    <template v-if="descriptionLines || photos" #description>
      <div
        v-for="line in descriptionLines"
        :key="line"
        class="item-card-skeleton__description"
        data-test-id="item-card-skeleton-description"
      >
        &nbsp;
      </div>

      <div v-if="photos" class="item-card-skeleton__photos">
        <div
          v-for="photo in 3"
          :key="photo"
          class="item-card-skeleton__photo"
          data-test-id="item-card-skeleton-photo"
        />
      </div>
    </template>

    <template v-if="value" #value>
      <div class="item-card-skeleton__value" data-test-id="item-card-skeleton-value">&nbsp;</div>
    </template>

    <template v-if="contentButtons" #default>
      <div class="item-card-skeleton__content-buttons">
        <div class="item-card-skeleton__content-button" data-test-id="item-card-skeleton-content-button" />

        <div class="item-card-skeleton__content-button" data-test-id="item-card-skeleton-content-button" />
      </div>
    </template>

    <template v-if="meta || status" #status>
      <div v-if="meta" class="item-card-skeleton__meta" data-test-id="item-card-skeleton-meta">&nbsp;</div>

      <div v-if="status" class="item-card-skeleton__status" data-test-id="item-card-skeleton-status" />
    </template>
  </VcItemCard>
</template>

<script setup lang="ts">
import { TABLE_SKELETON_ROWS_SIZE } from "@/ui-kit/constants";

interface IProps {
  /** Cards to draw; by default as many as `VcTable` draws rows. */
  rows?: number;
  descriptionLines?: number;
  value?: boolean;
  /** Two buttons in the card's content, not in its `#actions`. */
  contentButtons?: boolean;
  /** The product photos of an order, under the description. */
  photos?: boolean;
  /** The status chip in the footer. */
  status?: boolean;
  /** A footer text too long to share the chip's row on a phone. */
  meta?: boolean;
}

withDefaults(defineProps<IProps>(), {
  rows: TABLE_SKELETON_ROWS_SIZE,
  descriptionLines: 1,
});
</script>

<style lang="scss">
// A text block holds a space, so it is as high as the text it stands for.
.item-card-skeleton {
  &__title,
  &__description,
  &__value,
  &__photo,
  &__content-button,
  &__meta,
  &__status {
    @apply max-w-full animate-pulse rounded-[--vc-radius] bg-neutral-100;
  }

  &__title {
    @apply w-32;
  }

  &__description {
    @apply w-24;
  }

  &__value {
    @apply w-16;
  }

  &__photos {
    @apply my-1.5 flex gap-1.5;
  }

  &__photo {
    @apply size-12;
  }

  &__content-buttons {
    @apply flex items-center justify-between gap-2;
  }

  &__content-button {
    @apply h-[2.375rem] w-32;
  }

  &__meta {
    @apply me-auto w-60 text-xs;
  }

  &__status {
    @apply h-6 w-20 rounded-full;
  }
}
</style>
