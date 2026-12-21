<template>
  <div class="image-block" :class="background">
    <div class="image-block__container">
      <img v-if="image" :src="image" :alt="alttext" class="image-block__image" />
    </div>
  </div>
</template>

<script setup lang="ts">
export interface IProps {
  image: string;
  alttext: string;
  background?: string;
}

defineProps<IProps>();
</script>

<style lang="scss">
.image-block {
  @apply pb-16 pt-6;

  @media (width >= theme("screens.lg")) {
    @apply py-24;
  }

  &__container {
    @apply mx-auto w-full max-w-screen-2xl px-5;

    @media (width >= theme("screens.md")) {
      @apply px-12;
    }
  }
}
</style>
