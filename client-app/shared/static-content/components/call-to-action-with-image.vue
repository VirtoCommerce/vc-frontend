<template>
  <div
    class="call-to-action-with-image-block"
    :class="[background, { 'call-to-action-with-image-block--image-right': imagePosition === 'right' }]"
  >
    <div class="call-to-action-with-image-block__container">
      <div class="call-to-action-with-image-block__grid">
        <div class="call-to-action-with-image-block__content">
          <div class="call-to-action-with-image-block__title">{{ title }}</div>

          <div class="call-to-action-with-image-block__subtitle">{{ subtitle }}</div>

          <div v-if="buttons?.length" class="call-to-action-with-image-block__buttons">
            <VcButton
              v-for="(item, index) in buttons"
              :key="index"
              v-bind="{ ...getSectionLinkAttr(item.link), ...getPreviewFieldAttrs(`buttons.${index}.label`) }"
              class="call-to-action-with-image-block__button"
            >
              {{ item.label }}
            </VcButton>
          </div>
        </div>

        <div class="call-to-action-with-image-block__media">
          <VcImage :src="image" :alt="imageDescription" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getPreviewFieldAttrs, getSectionLinkAttr } from "../sections";

type ImagePositionType = "left" | "right";
type ButtonType = {
  label: string;
  link: string;
};

interface IProps {
  background?: string;
  title?: string;
  subtitle?: string;
  image?: string;
  imageDescription?: string;
  imagePosition?: ImagePositionType;
  buttons?: Array<ButtonType>;
}

defineProps<IProps>();
</script>

<style lang="scss">
.call-to-action-with-image-block {
  $imageRight: "";

  @apply pb-16 pt-6;

  @media (width >= theme("screens.lg")) {
    @apply py-24;
  }

  &--image-right {
    $imageRight: &;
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

  &__grid {
    @apply grid grid-cols-1 items-center gap-x-20 gap-y-10;

    @media (width >= theme("screens.lg")) {
      @apply grid-cols-2;
    }
  }

  &__content {
    @apply order-1;

    @media (width >= theme("screens.lg")) {
      @apply order-2;
    }

    #{$imageRight} & {
      @apply order-2;

      @media (width >= theme("screens.lg")) {
        @apply order-1;
      }
    }
  }

  &__title {
    @apply mb-4 text-2xl font-bold;

    @media (width >= theme("screens.lg")) {
      @apply text-5xl;
    }
  }

  &__subtitle {
    @apply text-lg;
  }

  &__buttons {
    @apply mt-6 flex gap-x-6;

    @media (width >= theme("screens.lg")) {
      @apply mt-14;
    }
  }

  &__button {
    @apply flex-1;

    @media (width >= theme("screens.lg")) {
      @apply flex-none;
    }
  }

  &__media {
    @apply order-2 aspect-video rounded bg-neutral-200;

    @media (width >= theme("screens.lg")) {
      @apply order-1;
    }

    #{$imageRight} & {
      @apply order-1;

      @media (width >= theme("screens.lg")) {
        @apply order-2;
      }
    }
  }
}
</style>
