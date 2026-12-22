<template>
  <div class="call-to-action-block" :class="background">
    <div class="call-to-action-block__container">
      <div class="call-to-action-block__content">
        <div class="call-to-action-block__title">{{ title }}</div>

        <div class="call-to-action-block__buttons">
          <VcButton
            v-for="(item, index) in buttons"
            :key="index"
            v-bind="{ ...getSectionLinkAttr(item.link), ...getPreviewFieldAttrs(`buttons.${index}.label`) }"
            class="call-to-action-block__button"
          >
            {{ item.label }}
          </VcButton>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getPreviewFieldAttrs, getSectionLinkAttr } from "../sections";

type ButtonType = {
  label: string;
  link: string;
};

interface IProps {
  background?: string;
  title?: string;
  buttons?: Array<ButtonType>;
}

defineProps<IProps>();
</script>

<style lang="scss">
.call-to-action-block {
  $dark: "";

  @apply py-10;

  @media (width >= theme("screens.lg")) {
    @apply py-24;
  }

  // The background is a class name that comes from page builder content.
  &.bg-neutral-800 {
    $dark: &;
  }

  &__container {
    @apply mx-auto w-full max-w-screen-xl px-5;

    @media (width >= theme("screens.md")) {
      @apply px-12;
    }
  }

  &__content {
    @apply flex flex-col items-center justify-between;

    @media (width >= theme("screens.lg")) {
      @apply block;
    }
  }

  &__title {
    @apply text-center text-2xl font-bold;

    @media (width >= theme("screens.lg")) {
      @apply text-3xl;
    }

    #{$dark} & {
      @apply text-additional-50;
    }
  }

  &__buttons {
    @apply mt-10 flex w-full items-center justify-center gap-x-6;
  }

  &__button {
    @apply flex-1;

    @media (width >= theme("screens.lg")) {
      @apply flex-none;
    }
  }
}
</style>
