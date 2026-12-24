<template>
  <div ref="demoHomeAnchor" class="demo-home">
    <DemoHomeHero />
    <DemoHomeCategories />
    <DemoHomePopular />
    <DemoHomeSuppliers />
    <DemoHomeWhyBuy />
    <DemoHomeChanges />
    <DemoHomeBrands />
    <DemoHomeCta />
  </div>
</template>

<script setup lang="ts">
import { useSeoMeta } from "@unhead/vue";
import { useElementVisibility } from "@vueuse/core";
import { useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { usePageTitle } from "@/core/composables/usePageTitle";
import { useSeoKeywords } from "@/core/composables/useSeoKeywords";
import {
  DemoHomeBrands,
  DemoHomeCategories,
  DemoHomeChanges,
  DemoHomeCta,
  DemoHomeHero,
  DemoHomePopular,
  DemoHomeSuppliers,
  DemoHomeWhyBuy,
} from "@/shared/demo-home";

const { t } = useI18n();

const demoHomeAnchor = useTemplateRef<HTMLElement>("demoHomeAnchor");
const demoHomeAnchorIsVisible = useElementVisibility(demoHomeAnchor);

const { title: pageTitle } = usePageTitle(t("pages.home.meta.title"));

useSeoMeta({
  title: () => (demoHomeAnchorIsVisible.value ? pageTitle.value : undefined),
  description: () => (demoHomeAnchorIsVisible.value ? t("pages.home.meta.description") : undefined),
  ogUrl: () => (demoHomeAnchorIsVisible.value ? window.location.toString() : undefined),
  ogTitle: () => (demoHomeAnchorIsVisible.value ? t("pages.home.meta.title") : undefined),
  ogDescription: () => (demoHomeAnchorIsVisible.value ? t("pages.home.meta.description") : undefined),
  ogType: () => (demoHomeAnchorIsVisible.value ? "website" : undefined),
});

useSeoKeywords(() => (demoHomeAnchorIsVisible.value ? t("pages.home.meta.keywords") : undefined));
</script>

<style lang="scss">
.demo-home {
  // The page's plates stand in a 1310px column, a gap apart.
  @apply mx-auto box-content flex max-w-[81.875rem] flex-col gap-[0.8125rem] px-3 pb-[1.625rem] pt-[0.8125rem];

  @media (width >= theme("screens.sm")) {
    @apply gap-[1.625rem] px-8 pb-[3.25rem] pt-[1.625rem];
  }
}
</style>
