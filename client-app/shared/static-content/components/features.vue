<template>
  <div class="features-block" :class="model.background">
    <div class="features-block__container">
      <VcTypography tag="h2" variant="h1" class="features-block__title">
        {{ model.title }}
      </VcTypography>

      <div class="features-block__subtitle">{{ model.subtitle }}</div>

      <div class="features-block__grid" :class="gridClass">
        <div v-for="(item, index) in model.columns" :key="index" class="features-block__item">
          <VcImage :src="item.image" class="features-block__image" lazy />

          <div class="features-block__item-title" v-bind="getPreviewFieldAttrs(`columns.${index}.title`)">
            {{ item.title }}
          </div>

          <div class="features-block__item-text" v-bind="getPreviewFieldAttrs(`columns.${index}.text`)">
            {{ item.text }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { getPreviewFieldAttrs } from "../sections";

type ModelType = {
  title: string;
  subtitle: string;
  background: string;
  columns: {
    title: string;
    text: string;
    image: string;
  }[];
};

const props = defineProps<{
  model: ModelType;
  settings: Record<string, unknown>;
}>();

const gridClass = computed(() => {
  const cols = props.model.columns.length;
  return {
    "features-block__grid--cols-2": cols % 2 === 0 && cols % 3 !== 0 && cols % 4 !== 0 && cols % 5 !== 0,
    "features-block__grid--cols-3": cols % 3 === 0 && cols % 4 !== 0 && cols % 5 !== 0,
    "features-block__grid--cols-4": cols % 4 === 0 && cols % 5 !== 0,
    "features-block__grid--cols-5": cols % 5 === 0,
  };
});
</script>

<style lang="scss">
.features-block {
  @apply py-10;

  @media (width >= theme("screens.lg")) {
    @apply py-24;
  }

  // The background is a class name that comes from page builder content.
  &.bg-neutral-800 {
    @apply text-additional-50;
  }

  &__container {
    @apply mx-auto w-full max-w-screen-xl px-5;

    @media (width >= theme("screens.md")) {
      @apply px-12;
    }
  }

  &__title {
    --vc-typography-text-transform: none;

    @apply mb-6 text-center;
  }

  &__subtitle {
    @apply text-center text-base;
  }

  &__grid {
    @apply mt-16 grid grid-cols-1 items-center gap-x-20 gap-y-10 px-8;

    @media (width >= theme("screens.lg")) {
      @apply px-0;
    }

    @each $cols in 2, 3, 4, 5 {
      &--cols-#{$cols} {
        @media (width >= theme("screens.lg")) {
          @apply grid-cols-#{$cols};
        }
      }
    }
  }

  &__item {
    @apply text-center;
  }

  &__image {
    @apply mx-auto mb-9 h-24;
  }

  &__item-title {
    @apply mb-3 text-2xl font-bold uppercase;
  }

  &__item-text {
    @apply text-sm;
  }
}
</style>
