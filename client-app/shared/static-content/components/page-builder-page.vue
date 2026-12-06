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

const { isThemeApplied } = useThemeSnapshot();

// Under a Site Builder theme only the sections draw these: the migration from Page Builder turns the settings into sections.
const hasBreadcrumbs = computed(
  () => !isThemeApplied() && !props.settings?.hideBreadcrumbs && !hasSection("breadcrumbs"),
);
const hasHeading = computed(() => !isThemeApplied() && !!props.settings?.header && !hasSection("page-heading"));

const sectionContext = computed(() => ({ settings: props.settings, pageName: props.title }));

/** A hidden section counts too: hiding it must not bring back what the page settings have. */
function hasSection(type: string): boolean {
  return props.content.some((item) => item.type === type);
}
</script>

<style lang="scss">
.page-builder-page {
  &__header {
    @apply mx-auto mt-7 w-full max-w-screen-2xl px-5 pb-5;

    @media (width >= theme("screens.md")) {
      @apply px-12;
    }

    @media (width >= theme("screens.lg")) {
      @apply pb-10;
    }
  }

  &__breadcrumbs {
    @apply mb-3;
  }
}
</style>
