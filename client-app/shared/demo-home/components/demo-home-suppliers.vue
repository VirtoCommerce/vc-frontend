<template>
  <DemoHomePlate tone="ink" class="demo-home-suppliers" :aria-labelledby="titleId">
    <DemoHomeHeading
      :eyebrow="t('pages.demo_home.suppliers.eyebrow')"
      :title="t('pages.demo_home.suppliers.title')"
      :title-id="titleId"
      inverse
    />

    <div class="demo-home-suppliers__body">
      <ul class="demo-home-suppliers__list">
        <li v-for="supplier in SUPPLIERS" :key="supplier.key" class="demo-home-suppliers__supplier">
          <span class="demo-home-suppliers__logo">
            <VcImage :src="supplier.logo" alt="" lazy class="demo-home-suppliers__image" />
          </span>

          <span class="demo-home-suppliers__name">{{ t(`pages.demo_home.suppliers.names.${supplier.key}`) }}</span>

          <span class="demo-home-suppliers__role">{{ t("pages.demo_home.suppliers.authorized") }}</span>
        </li>
      </ul>

      <ul class="demo-home-suppliers__stats">
        <li v-for="stat in STATS" :key="stat" class="demo-home-suppliers__stat">
          <span class="demo-home-suppliers__value">{{ t(`pages.demo_home.suppliers.stats.${stat}.value`) }}</span>

          <span class="demo-home-suppliers__label">{{ t(`pages.demo_home.suppliers.stats.${stat}.label`) }}</span>
        </li>
      </ul>
    </div>
  </DemoHomePlate>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { useComponentId } from "@/ui-kit/composables";
import DemoHomeHeading from "./demo-home-heading.vue";
import DemoHomePlate from "./demo-home-plate.vue";

const SUPPLIERS = [
  { key: "northline", logo: "demo-home-supplier-northline.webp" },
  { key: "cedar_pike", logo: "demo-home-supplier-cedar-pike.webp" },
  { key: "vantage", logo: "demo-home-supplier-vantage.webp" },
  { key: "rowan", logo: "demo-home-supplier-rowan.webp" },
] as const;

const STATS = ["skus", "suppliers", "fulfillment"] as const;

const { t } = useI18n();

const titleId = useComponentId("demo-home-suppliers");
</script>

<style lang="scss">
.demo-home-suppliers {
  $stat: "";

  &__body {
    @apply flex flex-col gap-6;

    @media (width >= theme("screens.sm")) {
      @apply gap-10;
    }
  }

  &__list {
    @apply grid grid-cols-2 gap-3;

    @media (width >= theme("screens.sm")) {
      @apply gap-6;
    }

    @media (width >= theme("screens.lg")) {
      @apply grid-cols-4;
    }
  }

  // The plate's own text colour, faded: it reads on the ink plate in either theme.
  &__supplier {
    @apply grid grid-cols-1 gap-2.5 rounded-[--vc-radius] border p-3.5;

    border-color: color-mix(in srgb, currentColor 16%, transparent);
    background-color: color-mix(in srgb, currentColor 6%, transparent);

    @media (width >= theme("screens.sm")) {
      @apply grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3.5 gap-y-0 p-[1.125rem];
    }
  }

  &__logo {
    @apply size-10 overflow-hidden rounded-[--vc-radius] bg-additional-50;

    @media (width >= theme("screens.sm")) {
      @apply row-span-2;
    }
  }

  &__image {
    @apply size-full;
  }

  &__name {
    @apply font-heading text-[0.9375rem] font-bold leading-tight;

    @media (width >= theme("screens.sm")) {
      @apply self-end;
    }
  }

  &__role {
    @apply text-xs opacity-70;

    @media (width >= theme("screens.sm")) {
      @apply self-start;
    }
  }

  &__stats {
    @apply grid gap-3;

    @media (width >= theme("screens.sm")) {
      @apply grid-cols-3 gap-6;
    }
  }

  &__stat {
    $stat: &;

    @apply grid rounded-[--vc-radius] border px-6 py-4;

    border-color: color-mix(in srgb, currentColor 16%, transparent);
  }

  &__value {
    @apply font-heading text-[clamp(2.125rem,1.913rem+1.062vw,2.875rem)] font-black leading-[1.087] tabular-nums;

    #{$stat}:first-child & {
      @apply text-primary-400;
    }

    #{$stat}:nth-child(2) & {
      @apply text-[--header-top-link-color];
    }
  }

  &__label {
    @apply text-base font-bold;
  }
}
</style>
