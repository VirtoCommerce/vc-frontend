<template>
  <div class="title-block" :class="background">
    <div class="title-block__container">
      <component v-if="title?.trim()" :is="headingTag" class="title-block__title">{{ title }}</component>

      <p>{{ subtitle }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { toHeadingTag } from "../sections";

export interface IProps {
  heading: string;
  title?: string;
  subtitle?: string;
  background?: string;
}

const props = defineProps<IProps>();

const headingTag = computed(() => toHeadingTag(props.heading));
</script>

<style lang="scss">
.title-block {
  @apply pb-16 pt-6;

  @media (width >= theme("screens.lg")) {
    @apply py-24;
  }

  // The background is a class name that comes from page builder content.
  &.bg-neutral-800 {
    @apply text-additional-50;
  }

  &__container {
    @apply mx-auto w-full max-w-screen-2xl px-5;

    @media (width >= theme("screens.md")) {
      @apply px-12;
    }
  }

  &__title {
    @apply text-2xl;
  }
}
</style>
