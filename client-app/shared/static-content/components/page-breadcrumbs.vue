<template>
  <div class="page-breadcrumbs">
    <VcBreadcrumbs class="page-breadcrumbs__items" :items="breadcrumbs" />
  </div>
</template>

<script setup lang="ts">
import { useBreadcrumbs } from "@/core/composables";

interface IProps {
  /** The breadcrumb's leaf, from the page that renders the section. */
  pageName?: string;
}

const props = defineProps<IProps>();

const breadcrumbs = useBreadcrumbs(() => (props.pageName ? [{ title: props.pageName }] : []));
</script>

<style lang="scss">
@use "@/assets/styles/page-header-box" as *;

.page-breadcrumbs {
  @include page-header-box;

  /* The designer's preview puts an empty scroll anchor before each section. */
  &:where(:has(+ .page-heading, + .empty-block-for-scroll-to + .page-heading)) {
    @apply pb-0;
  }

  &__items {
    @apply mb-3;
  }
}
</style>
