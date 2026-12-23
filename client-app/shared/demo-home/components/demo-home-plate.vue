<template>
  <VcWidget class="demo-home-plate" :class="{ 'demo-home-plate--ink': tone === 'ink' }">
    <template #default-container>
      <div class="demo-home-plate__content" :class="contentClass">
        <slot />
      </div>
    </template>
  </VcWidget>
</template>

<script setup lang="ts">
interface IProps {
  tone?: "default" | "ink";
  /** The section's own class for the plate's content box, where the section lays out its rows. */
  contentClass?: string;
}

withDefaults(defineProps<IProps>(), {
  tone: "default",
});
</script>

<style lang="scss">
.demo-home-plate {
  $ink: "";

  // The kit draws the ink plate from its widget colours.
  &--ink {
    $ink: &;

    --vc-widget-bg-color: theme("colors.secondary.900");
    --vc-widget-border-color: theme("colors.secondary.900");
  }

  // The row gap between a plate's heading and content.
  &__content {
    @apply grid gap-y-5 p-6;

    @media (width >= theme("screens.lg")) {
      @apply p-8;
    }

    #{$ink} & {
      @apply text-additional-50;
    }
  }
}
</style>
