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
@use "@/assets/styles/page-header-box" as *;

.page-heading {
  @include page-header-box;

  /* The designer's preview puts an empty scroll anchor before each section. */
  :where(.page-breadcrumbs, .page-breadcrumbs + .empty-block-for-scroll-to) + & {
    @apply mt-0;
  }
}
</style>
