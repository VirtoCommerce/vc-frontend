<template>
  <span class="app-logo" :class="{ 'app-logo--paired': isPaired }">
    <!-- Both images name the store: the one the surface's colour hides has display: none, so it is never announced. -->
    <VcImage :src="logoUrl" :alt="$context.storeName" class="app-logo__image app-logo__image--on-light" />

    <VcImage
      v-if="isPaired"
      :src="darkLogoUrl"
      :fallback-src="logoUrl"
      :alt="$context.storeName"
      class="app-logo__image app-logo__image--on-dark"
    />
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useWhiteLabeling } from "@/core/composables";

const { logoUrl, darkLogoUrl } = useWhiteLabeling();

const isPaired = computed(() => !!darkLogoUrl.value && darkLogoUrl.value !== logoUrl.value);
</script>

<style lang="scss">
// Registered as a colour, so a style query compares the computed colour, not the text of the declaration.
@property --app-logo-ink {
  syntax: "<color>";
  inherits: false;
  initial-value: transparent;
}

.app-logo {
  $paired: "";

  &--paired {
    $paired: &;
  }

  // The ink takes on the surface: white on a dark colour, black on a light one. The surface states the opaque colour it
  // paints under the logo in --app-logo-bg-color; with none stated the ink stays at its initial value, which is neither,
  // so the main logo shows.
  --app-logo-ink: oklch(from var(--app-logo-bg-color) clamp(0, (0.6 - l) * 1000, 1) 0 0 / 1);

  @apply block;

  // Paper is white: no surface colour, so the main logo.
  @media print {
    --app-logo-bg-color: initial;
  }

  // The surface sizes the logo with its own class on the root, as it sized a bare image: the images take that box and,
  // as a bare image did, stay within its width.
  &__image {
    @apply block h-[inherit] max-h-[inherit] min-h-[inherit] w-[inherit] min-w-[inherit] max-w-full;

    &--on-light {
      @container style(--app-logo-ink: oklch(1 0 0)) {
        #{$paired} & {
          @apply hidden;
        }
      }
    }

    // Shown only where the query holds, never hidden by its negation: a browser without style queries reads both as
    // false and keeps the light-background logo alone.
    &--on-dark {
      @apply hidden;

      @container style(--app-logo-ink: oklch(1 0 0)) {
        @apply block;
      }
    }
  }
}
</style>
