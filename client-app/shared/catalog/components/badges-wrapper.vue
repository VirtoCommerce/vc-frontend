<template>
  <div :class="['badges-wrapper', { 'badges-wrapper--mobile-view--compact': mobileView === 'compact' }]">
    <slot />
  </div>
</template>

<script setup lang="ts">
interface IProps {
  /** `compact`: in a VcProductCard's compact row the badges lie on the photo without a white plate and wrap, each on one line. */
  mobileView?: "default" | "compact";
}

withDefaults(defineProps<IProps>(), {
  mobileView: "default",
});
</script>

<style lang="scss">
@use "@/ui-kit/styles/product-card-compact" as *;

.badges-wrapper {
  --radius: var(--badges-wrapper-radius, calc(var(--vc-radius, 0.5rem) + 2px));

  @apply absolute -left-px -top-px flex items-center gap-1 z-[1] bg-additional-50 max-w-full rounded-br-[--radius] pb-0.5 pr-0.5 pl-px pt-px;

  // Straight on the photo, with no plate of their own: it would cover most of the row's small photo.
  &--mobile-view--compact {
    @include product-card-compact {
      --vc-badge-max-width: none;

      @apply left-0 top-0 flex-wrap gap-0.5 whitespace-nowrap bg-transparent p-0;

      &::after,
      &::before {
        @apply hidden;
      }
    }
  }

  &:empty {
    @apply hidden;
  }

  &::after,
  &::before {
    @apply content-[''] absolute size-[--radius];

    background-image: radial-gradient(
      circle at right bottom,
      transparent var(--radius),
      var(--color-additional-50) var(--radius)
    );
  }

  &::after {
    @apply top-0 -right-[--radius];
  }

  &::before {
    @apply left-0 -bottom-[--radius];
  }
}
</style>
