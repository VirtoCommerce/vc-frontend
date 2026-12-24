<template>
  <div class="text-block" :class="background">
    <div class="text-block__container">
      <component v-if="title?.trim()" :is="headingTag" class="text-block__title">{{ title }}</component>

      <!-- eslint-disable-next-line vue/no-v-html -- the value is sanitized -->
      <div v-html="contentValue" class="text-block__content"></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { sanitizeSectionHtml, toHeadingTag } from "../sections";

export interface IProps {
  heading: string;
  title?: string;
  background?: string;
  text: string | { html: string };
}

const props = defineProps<IProps>();

const headingTag = computed(() => toHeadingTag(props.heading));

const contentValue = computed(() => {
  return sanitizeSectionHtml(typeof props.text === "object" ? props.text?.html : props.text);
});
</script>

<style lang="scss">
.text-block {
  @apply pb-16 pt-6;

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
    @apply mb-3 text-2xl;
  }

  &__content {
    @apply text-lg;

    p {
      margin-bottom: 1.5rem;
    }

    ul {
      list-style: disc inside;
      margin-bottom: 1.5rem;
    }

    a {
      font-weight: bold;
    }
  }
}
</style>
