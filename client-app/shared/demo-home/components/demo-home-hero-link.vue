<template>
  <RouterLink
    :to="to"
    class="demo-home-hero-link"
    :class="[`demo-home-hero-link--${tone}`, `demo-home-hero-link--${corner}`]"
  >
    <span class="demo-home-hero-link__icon">
      <VcIcon :name="icon" size="sm" />
    </span>

    <span class="demo-home-hero-link__body">
      <span class="demo-home-hero-link__title">{{ title }}</span>
      <span class="demo-home-hero-link__text">{{ text }}</span>
    </span>
  </RouterLink>
</template>

<script setup lang="ts">
import type { RouteLocationRaw } from "vue-router";

interface IProps {
  to: RouteLocationRaw;
  icon: string;
  title: string;
  text: string;
  tone?: "primary" | "ink";
  /** The corner of the picture the link is cut into. */
  corner?: "top-right" | "bottom-left";
}

withDefaults(defineProps<IProps>(), {
  tone: "primary",
  corner: "top-right",
});
</script>

<style lang="scss">
@use "@/ui-kit/styles/focus-ring" as *;

.demo-home-hero-link {
  $primary: "";
  $ink: "";

  // The link is cut into a corner of the picture: it takes the plate's colour, and its fillets round the picture's
  // corners on both sides of it. Physical sides throughout: the picture does not mirror.
  @apply absolute z-[1] flex w-[9.25rem] flex-col gap-2 p-3.5 text-neutral-950;

  background-color: var(--vc-widget-bg-color, theme("colors.additional.50"));

  @media (width >= theme("screens.sm")) {
    @apply w-44 gap-[0.6875rem] p-4;
  }

  @media (width >= theme("screens.lg")) {
    @apply p-5;
  }

  @media (width >= theme("screens.xl")) {
    @apply w-[12.25rem];
  }

  @media (width >= theme("screens.2xl")) {
    @apply w-[13.125rem];
  }

  // A fillet is the link's own colour with a quarter circle cut out of it; each corner places its circle.
  &::before,
  &::after {
    @apply pointer-events-none absolute size-[calc(var(--vc-radius)*2)] content-[''];

    background-color: inherit;
  }

  &:focus-visible {
    @include focus-ring($inset: true);
  }

  &--top-right {
    @apply right-0 top-0 rounded-bl-[calc(var(--vc-radius)*1.75)];

    @media (width >= theme("screens.sm")) {
      @apply rounded-bl-[calc(var(--vc-radius)*2)];
    }

    @media (width >= theme("screens.lg")) {
      @apply pr-[1.375rem] pt-[1.375rem];
    }

    &::before,
    &::after {
      mask-image: radial-gradient(circle farthest-side at 0 100%, transparent calc(100% - 0.5px), currentColor 100%);
    }

    &::before {
      @apply right-full top-0;
    }

    &::after {
      @apply right-0 top-full;
    }
  }

  &--bottom-left {
    @apply bottom-0 left-0 rounded-tr-[calc(var(--vc-radius)*1.75)];

    @media (width >= theme("screens.sm")) {
      @apply rounded-tr-[calc(var(--vc-radius)*2)];
    }

    @media (width >= theme("screens.lg")) {
      @apply pb-[1.375rem] pl-[1.375rem];
    }

    &::before,
    &::after {
      mask-image: radial-gradient(circle farthest-side at 100% 0, transparent calc(100% - 0.5px), currentColor 100%);
    }

    &::before {
      @apply bottom-0 left-full;
    }

    &::after {
      @apply bottom-full left-0;
    }
  }

  &--primary {
    $primary: &;
  }

  &--ink {
    $ink: &;
  }

  &__icon {
    @apply flex size-10 items-center justify-center rounded-[--vc-radius] text-additional-50;

    #{$primary} & {
      @apply bg-primary-500;
    }

    #{$ink} & {
      @apply bg-secondary-900;
    }
  }

  &__body {
    @apply flex flex-col;
  }

  &__title {
    @apply text-[0.8125rem] font-bold leading-4;

    @media (width >= theme("screens.sm")) {
      @apply text-[0.9375rem] leading-[1.1875rem];
    }
  }

  &__text {
    @apply mt-1 text-xs leading-4 text-neutral-600;

    @media (width >= theme("screens.sm")) {
      @apply text-[0.8125rem] leading-[1.125rem];
    }
  }
}
</style>
