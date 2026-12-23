<template>
  <section class="demo-home-plate" :class="{ 'demo-home-plate--ink': tone === 'ink' }">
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
  // The row gap between a plate's heading and content.
  @apply grid gap-y-5 rounded-[--vc-radius] border border-neutral-200 bg-additional-50 p-6 shadow-md;

  @media (width >= theme("screens.lg")) {
    @apply p-8;
  }

  &--ink {
    @include demo-home-ink;
  }
}
</style>
