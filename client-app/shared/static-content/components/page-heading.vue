<template>
  <div v-if="text?.trim()" class="page-heading">
    <VcTypography tag="h1">{{ text }}</VcTypography>
  </div>
</template>

<script setup lang="ts">
interface IProps {
  text?: string;
}

defineProps<IProps>();
</script>

<style lang="scss">
.page-heading {
  @apply mx-auto mt-7 w-full max-w-screen-2xl px-5 pb-5;

  @media (width >= theme("screens.md")) {
    @apply px-12;
  }

  @media (width >= theme("screens.lg")) {
    @apply pb-10;
  }

  /* The designer's preview puts an empty scroll anchor before each section. */
  :where(.page-breadcrumbs, .page-breadcrumbs + .empty-block-for-scroll-to) + & {
    @apply mt-0;
  }
}
</style>
