<template>
  <RouterLink
    :to="to"
    :class="['demo-home-hero-link', `demo-home-hero-link--${tone}`, `demo-home-hero-link--${corner}`]"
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
  tone?: "accent" | "ink";
  /** The corner of the picture the link is cut into. */
  corner?: "top-right" | "bottom-left";
}

withDefaults(defineProps<IProps>(), {
  tone: "accent",
  corner: "top-right",
});
</script>

<style lang="scss">
@use "@/ui-kit/styles/focus-ring" as *;

.demo-home-hero-link {
  $accent: "";
  $ink: "";

  // The link is cut into a corner of the picture: it takes the plate's colour, and its fillets round the picture's
  // corners on both sides of it. Physical sides throughout: the picture does not mirror.
  --demo-home-hero-link-notch-color: theme("colors.additional.50");
  --demo-home-hero-link-fillet-radius: calc(var(--vc-radius) * 2);
  --demo-home-hero-link-radius: calc(var(--vc-radius) * 1.75);

  @apply absolute z-[1] flex w-[9.25rem] flex-col gap-2 p-3.5 text-neutral-950;

  background-color: var(--demo-home-hero-link-notch-color);

  @media (width >= theme("screens.sm")) {
    --demo-home-hero-link-radius: calc(var(--vc-radius) * 2);

    @apply w-[clamp(9rem,5rem+17vw,11rem)] gap-[0.6875rem] p-4;
  }

  @media (width >= theme("screens.lg")) {
    @apply w-[clamp(10.5rem,6.205rem+7.636vw,13.125rem)] p-5;
  }

  &::before,
  &::after {
    @apply pointer-events-none absolute size-[--demo-home-hero-link-fillet-radius] content-[''];

    background-image: radial-gradient(
      circle at var(--fillet-center),
      transparent calc(var(--demo-home-hero-link-fillet-radius) - 0.5px),
      var(--demo-home-hero-link-notch-color) var(--demo-home-hero-link-fillet-radius)
    );
  }

  &:focus-visible {
    @include focus-ring($inset: true);
  }

  &--top-right {
    --fillet-center: 0 100%;

    @apply right-0 top-0 rounded-bl-[--demo-home-hero-link-radius];

    @media (width >= theme("screens.lg")) {
      @apply pr-[1.375rem] pt-[1.375rem];
    }

    &::before {
      @apply right-full top-0;
    }

    &::after {
      @apply right-0 top-full;
    }
  }

  &--bottom-left {
    --fillet-center: 100% 0;

    @apply bottom-0 left-0 rounded-tr-[--demo-home-hero-link-radius];

    @media (width >= theme("screens.lg")) {
      @apply pb-[1.375rem] pl-[1.375rem];
    }

    &::before {
      @apply bottom-0 left-full;
    }

    &::after {
      @apply bottom-full left-0;
    }
  }

  &--accent {
    $accent: &;
  }

  &--ink {
    $ink: &;
  }

  &__icon {
    @apply flex size-10 items-center justify-center rounded-[--vc-radius] text-additional-50;

    #{$accent} & {
      @apply bg-primary-500;
    }

    #{$ink} & {
      @apply bg-[--header-top-bg-color] text-[--header-top-text-color];
    }
  }

  &__body {
    @apply flex flex-col;
  }

  &__title {
    @apply text-[0.8125rem] font-bold leading-tight;

    @media (width >= theme("screens.sm")) {
      @apply text-[0.9375rem];
    }
  }

  &__text {
    @apply mt-1 text-xs leading-[1.35] text-neutral-600;

    @media (width >= theme("screens.sm")) {
      @apply text-[0.8125rem];
    }
  }
}
</style>
