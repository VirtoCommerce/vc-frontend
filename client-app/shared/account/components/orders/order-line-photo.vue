<template>
  <span class="order-line-photo">
    <VcImage class="order-line-photo__image" :src="src" size-suffix="sm" alt="" lazy />

    <slot />
  </span>
</template>

<script setup lang="ts">
interface IProps {
  src?: string;
}

defineProps<IProps>();
</script>

<style lang="scss">
.order-line-photo {
  --vc-image-object-fit: contain;

  @apply relative flex shrink-0 items-center justify-center rounded-[--vc-radius] border border-neutral-200 bg-additional-50 p-0.5;

  &__image {
    @apply size-full rounded-[inherit];
  }
}
</style>
