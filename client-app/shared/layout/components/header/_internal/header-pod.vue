<template>
  <button type="button" class="header-pod" :class="{ 'header-pod--opened': opened }">
    <slot />
  </button>
</template>

<script setup lang="ts">
interface IProps {
  opened?: boolean;
}

defineProps<IProps>();
</script>

<style lang="scss">
// The round trigger of the header's account and organizations menus: one look for the pair.
.header-pod {
  $opened: "";

  --bg-color: theme("colors.neutral.200");
  --text-color: theme("colors.neutral.800");
  --vc-icon-color: currentColor;

  @apply grid size-[2.125rem] flex-none place-items-center rounded-full bg-[--bg-color] text-[--text-color];

  &--opened {
    $opened: &;

    --bg-color: theme("colors.secondary.800");
    --text-color: theme("colors.additional.50");
  }

  &:hover:not(#{$opened}) {
    --bg-color: theme("colors.neutral.300");
    // A step deeper than the rest ink: neutral-800 on this fill falls under 4.5:1 in coffee and watermelon dark.
    --text-color: theme("colors.neutral.900");
  }

  @media (prefers-reduced-motion: no-preference) {
    @apply transition-colors;
  }
}
</style>
