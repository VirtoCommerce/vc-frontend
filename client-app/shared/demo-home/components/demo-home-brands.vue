<template>
  <DemoHomePlate class="demo-home-brands" :aria-labelledby="titleId">
    <div class="demo-home-brands__body">
      <h2 :id="titleId" class="demo-home-brands__title">{{ t("pages.demo_home.brands.eyebrow") }}</h2>

      <ul class="demo-home-brands__list">
        <li v-for="brand in BRANDS" :key="brand.logo" class="demo-home-brands__brand">
          <VcImage :src="brand.logo" :alt="brand.name" lazy class="demo-home-brands__logo" />
        </li>
      </ul>
    </div>
  </DemoHomePlate>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { useComponentId } from "@/ui-kit/composables";
import DemoHomePlate from "./demo-home-plate.vue";

// Brand names are proper nouns: the alt text stays untranslated.
const BRANDS = [
  { logo: "demo-home-brand-northline.webp", name: "Northline" },
  { logo: "demo-home-brand-cedar-pike.webp", name: "Cedar & Pike" },
  { logo: "demo-home-brand-harbor.webp", name: "Harbor" },
  { logo: "demo-home-brand-vantage.webp", name: "Vantage MRO" },
  { logo: "demo-home-brand-rowan.webp", name: "Rowan" },
  { logo: "demo-home-brand-delta.webp", name: "Delta" },
] as const;

const { t } = useI18n();

const titleId = useComponentId("demo-home-brands");
</script>

<style lang="scss">
@use "@/shared/demo-home/styles/demo-home-mixins" as *;

.demo-home-brands {
  &__body {
    @apply grid gap-y-[1.375rem];
  }

  &__title {
    @include demo-home-eyebrow;
  }

  &__list {
    @apply grid grid-cols-2 items-center gap-6;

    @media (width >= theme("screens.sm")) {
      @apply grid-cols-3;
    }

    @media (width >= theme("screens.xl")) {
      @apply grid-cols-6;
    }
  }

  &__brand {
    @apply flex justify-center;
  }

  &__logo {
    @apply h-auto w-[calc(100%-0.625rem)] max-w-[calc(14rem-0.625rem)];
  }
}
</style>
