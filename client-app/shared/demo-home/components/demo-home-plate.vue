<template>
  <section :class="['demo-home-plate', `demo-home-plate--${tone}`]">
    <slot />
  </section>
</template>

<script setup lang="ts">
interface IProps {
  tone?: "default" | "ink";
}

withDefaults(defineProps<IProps>(), {
  tone: "default",
});
</script>

<style lang="scss">
@use "@/shared/demo-home/styles/demo-home-mixins" as *;

.demo-home-plate {
  // The row gap between a plate's heading and content; a section may set `--demo-home-plate-gap`.
  @apply grid gap-y-[var(--demo-home-plate-gap,1.25rem)] rounded-[--vc-radius] border border-neutral-200 bg-additional-50 p-6 shadow-md;

  @media (width >= theme("screens.lg")) {
    @apply p-8;
  }

  &--ink {
    @include demo-home-ink;
  }
}
</style>
