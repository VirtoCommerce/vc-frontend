<template>
  <div class="page-builder-page">
    <PageTemplate :page-settings="settings" :permalink="permalink" :object-type="objectType">
      <div v-if="hasBreadcrumbs || hasHeading" class="page-builder-page__header">
        <VcBreadcrumbs
          v-if="hasBreadcrumbs"
          class="page-builder-page__breadcrumbs"
          :items="breadcrumbs"
        ></VcBreadcrumbs>

        <VcTypography v-if="hasHeading" tag="h1">
          {{ settings.header }}
        </VcTypography>
      </div>

      <PageBuilderSections :items="content" :context="sectionContext" />
    </PageTemplate>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useBreadcrumbs } from "@/core/composables";
import { useThemeSnapshot } from "@/core/theme-snapshot";
import PageBuilderSections from "./page-builder-sections.vue";
import PageTemplate from "./page-template.vue";

interface IProps {
  settings: Record<string, unknown>;
  content: Array<{ id?: string; [key: string]: unknown }>;
  /** The breadcrumb's leaf. */
  title: string;
  permalink?: string;
  objectType?: string;
}

const props = defineProps<IProps>();

const breadcrumbs = useBreadcrumbs(() => [{ title: props.title }] as IBreadcrumb[]);

const { theme } = useThemeSnapshot();

// Under a Site Builder theme only a section draws the breadcrumbs: they show by default, and the Site Builder designer has no field to hide them.
const hasBreadcrumbs = computed(() => !theme.value && !props.settings?.hideBreadcrumbs && !hasSection("breadcrumbs"));
const hasHeading = computed(() => !!props.settings?.header && !hasSection("page-heading"));

const sectionContext = computed(() => ({ settings: props.settings, pageName: props.title }));

/** A hidden section counts too: hiding it must not bring back what the page settings have. */
function hasSection(type: string): boolean {
  return props.content.some((item) => item.type === type);
}
</script>

<style lang="scss">
@use "@/assets/styles/page-header-box" as *;

.page-builder-page {
  &__header {
    @include page-header-box;
  }

  &__breadcrumbs {
    @apply mb-3;
  }
}
</style>
