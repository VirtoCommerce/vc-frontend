<template>
  <div class="page-breadcrumbs">
    <VcBreadcrumbs class="page-breadcrumbs__items" :items="breadcrumbs" />
  </div>
</template>

<script setup lang="ts">
import { useBreadcrumbs } from "@/core/composables";

interface IProps {
  /** The breadcrumb's leaf, from the page that renders the section. */
  pageTitle?: string;
}

const props = defineProps<IProps>();

const breadcrumbs = useBreadcrumbs(() => (props.pageTitle ? [{ title: props.pageTitle }] : []));
</script>

<style lang="scss">
.page-breadcrumbs {
  @apply mx-auto mt-7 w-full max-w-screen-2xl px-5 pb-5;

  @media (width >= theme("screens.md")) {
    @apply px-12;
  }

  @media (width >= theme("screens.lg")) {
    @apply pb-10;
  }

  /* The designer's preview puts an empty scroll anchor before each section. */
  &:has(+ .page-heading, + .empty-block-for-scroll-to + .page-heading) {
    @apply pb-0;
  }

  & + .page-heading,
  & + .empty-block-for-scroll-to + .page-heading {
    @apply mt-0;
  }

  &__items {
    @apply mb-3;
  }
}
</style>
