<template>
  <div
    class="demo-home-why-buy-card"
    :class="[`demo-home-why-buy-card--${tone}`, { 'demo-home-why-buy-card--large': large }]"
  >
    <h3 class="demo-home-why-buy-card__title">{{ title }}</h3>

    <p class="demo-home-why-buy-card__text">{{ text }}</p>
  </div>
</template>

<script setup lang="ts">
interface IProps {
  title: string;
  text: string;
  tone: "primary" | "neutral" | "ink";
  large?: boolean;
}

defineProps<IProps>();
</script>

<style lang="scss">
@use "@/shared/demo-home/styles/demo-home-mixins" as *;

.demo-home-why-buy-card {
  $neutral: "";

  @apply flex flex-col rounded-[--vc-radius] px-6 py-[1.625rem];

  &--primary {
    @apply bg-primary-500 text-additional-50;
  }

  &--neutral {
    $neutral: &;

    @apply bg-neutral-100 text-neutral-950;
  }

  &--ink {
    @include demo-home-ink;
  }

  &--large {
    @media (width >= theme("screens.lg")) {
      @apply px-[1.875rem] pb-8 pt-7;
    }
  }

  &__title {
    @apply font-heading text-xl font-black leading-[1.2];

    @media (width >= theme("screens.sm")) {
      @apply text-[1.625rem] leading-8;
    }
  }

  &__text {
    @apply mt-2.5 text-sm leading-normal;

    @media (width >= theme("screens.sm")) {
      @apply text-[0.9375rem] leading-[1.4375rem];
    }

    #{$neutral} & {
      @apply text-neutral-700;
    }
  }
}
</style>
