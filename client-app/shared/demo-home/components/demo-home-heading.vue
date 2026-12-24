<template>
  <div class="demo-home-heading" :class="{ 'demo-home-heading--inverse': inverse }">
    <div class="demo-home-heading__copy">
      <p class="demo-home-heading__eyebrow">{{ eyebrow }}</p>

      <VcTypography :id="titleId" tag="h2" text-transform="none" class="demo-home-heading__title">
        {{ title }}
      </VcTypography>
    </div>

    <VcButton
      v-if="to && linkText"
      :to="to"
      size="sm"
      color="secondary"
      variant="outline"
      append-icon="arrow-right"
      class="demo-home-heading__link"
    >
      {{ linkText }}
    </VcButton>
  </div>
</template>

<script setup lang="ts">
import type { RouteLocationRaw } from "vue-router";

interface IProps {
  eyebrow: string;
  title: string;
  titleId: string;
  to?: RouteLocationRaw;
  linkText?: string;
  inverse?: boolean;
}

defineProps<IProps>();
</script>

<style lang="scss">
@use "@/shared/demo-home/styles/demo-home-mixins" as *;

.demo-home-heading {
  $inverse: "";

  // Below `lg` the link leaves the heading's row for the plate's last row, at full width.
  @apply contents;

  @media (width >= theme("screens.lg")) {
    @apply flex flex-wrap items-end justify-between gap-4;
  }

  &--inverse {
    $inverse: &;
  }

  // The title's colour: the kit typography takes its parent's. On the ink plate, the plate's own.
  &__copy {
    @apply text-secondary-900;

    #{$inverse} & {
      @apply text-inherit;
    }
  }

  &__eyebrow {
    @include demo-home-eyebrow;

    @apply mb-2;

    #{$inverse} & {
      @apply text-primary-200;
    }
  }

  &__title {
    @include demo-home-title;
  }

  &__link {
    @apply order-last w-full;

    @media (width >= theme("screens.lg")) {
      @apply w-auto;
    }
  }
}
</style>
