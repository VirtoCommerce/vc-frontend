<template>
  <div class="vc-product-properties">
    <slot />
  </div>
</template>

<style lang="scss">
.vc-product-properties {
  $self: &;

  @at-root .vc-product-card {
    #{$self} {
      grid-area: properties;
    }

    &--view-mode {
      &--grid #{$self} {
        --vc-property-font-size: theme("fontSize.sm");

        @apply order-4 mt-3;

        @container (min-width: theme("containers.xxs")) {
          --vc-property-font-size: theme("fontSize.xs");
        }
      }

      // An aligned card is not a size container, so this block measures itself: 11.375rem is a 14rem card
      // minus its 1.25rem padding and 1px border on each side.
      &--grid.vc-product-card--align-rows #{$self} {
        --vc-property-font-size: theme("fontSize.sm");

        @apply @container;

        & > * {
          @container (min-width: 11.375rem) {
            --vc-property-font-size: theme("fontSize.xs");
          }
        }
      }

      &--list {
        #{$self} {
          @apply hidden;

          @container (min-width: theme("containers.4xl")) {
            @apply block mt-0 ms-3 w-60;
          }

          @container (min-width: theme("containers.5xl")) {
            @apply w-64;
          }
        }
      }

      &--item {
        #{$self} {
          @apply mt-1;

          @container (min-width: theme("containers.2xl")) {
            @apply mt-0 ms-3 w-[8.75rem];
          }

          @container (min-width: theme("containers.3xl")) {
            @apply w-[9.75rem];
          }

          @container (min-width: theme("containers.4xl")) {
            @apply w-60;
          }
        }
      }
    }
  }
}
</style>
