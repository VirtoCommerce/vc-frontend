<template>
  <div class="block-subscribe-form" :class="background">
    <div class="block-subscribe-form__container">
      <div class="block-subscribe-form__title">{{ title }}</div>

      <div class="block-subscribe-form__subtitle">{{ subtitle }}</div>

      <VcInput class="block-subscribe-form__input" :placeholder="placeholder" />

      <div class="block-subscribe-form__footer">
        <div class="block-subscribe-form__agreement">
          <VcCheckbox class="block-subscribe-form__checkbox">
            <!-- eslint-disable-next-line vue/no-v-html -- the value is sanitized -->
            <span v-html="checkboxHtml" class="block-subscribe-form__checkbox-label"></span>
          </VcCheckbox>
        </div>

        <VcButton class="block-subscribe-form__button">
          {{ buttonText }}
        </VcButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { sanitizeSectionHtml } from "../sections";

export interface IProps {
  background?: string;
  title?: string;
  subtitle?: string;
  placeholder?: string;
  checkboxText?: string;
  buttonText?: string;
}

const props = defineProps<IProps>();

const checkboxHtml = computed(() => sanitizeSectionHtml(props.checkboxText));
</script>

<style lang="scss">
.block-subscribe-form {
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
    @apply mx-auto w-full max-w-screen-xl px-14;

    @media (width >= theme("screens.lg")) {
      @apply px-32;
    }
  }

  &__title {
    @apply mb-4 text-center text-2xl font-bold;

    @media (width >= theme("screens.lg")) {
      @apply text-4xl;
    }

    #{$dark} & {
      @apply text-additional-50;
    }
  }

  &__subtitle {
    @apply mb-8 text-center text-lg font-bold;

    #{$dark} & {
      @apply text-additional-50;
    }
  }

  &__input {
    @apply mx-auto max-w-lg;
  }

  &__footer {
    @apply text-center;
  }

  &__agreement {
    @apply mt-4;

    #{$dark} & {
      @apply text-additional-50;
    }
  }

  &__checkbox {
    @apply inline-flex;
  }

  &__checkbox-label a {
    @apply text-[--link-color] hover:text-[--link-hover-color];
  }

  &__button {
    @apply mt-10;
  }
}
</style>
