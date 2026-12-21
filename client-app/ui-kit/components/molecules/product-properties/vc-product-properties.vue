<template>
  <div class="vc-product-properties">
    <slot />
  </div>
</template>

<script setup lang="ts">
import { provide } from "vue";
import { vcPropertyGroupedKey } from "@/ui-kit/components/atoms/property/vc-property-context";

provide(vcPropertyGroupedKey, true);
</script>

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

      &--list.vc-product-card--with-status #{$self} {
        @container (min-width: theme("containers.4xl")) {
          @apply mt-1 ms-0 w-full max-w-64;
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
