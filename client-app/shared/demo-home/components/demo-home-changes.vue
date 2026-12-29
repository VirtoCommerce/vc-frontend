<template>
  <DemoHomePlate class="demo-home-changes" :aria-labelledby="titleId">
    <DemoHomeHeading
      :eyebrow="t('pages.demo_home.changes.eyebrow')"
      :title="t('pages.demo_home.changes.title')"
      :title-id="titleId"
    />

    <div class="demo-home-changes__grid">
      <ul class="demo-home-changes__stats">
        <li v-for="stat in STATS" :key="stat" class="demo-home-changes__stat">
          <span class="demo-home-changes__value">{{ t(`pages.demo_home.changes.stats.${stat}.value`) }}</span>

          <span class="demo-home-changes__label">{{ t(`pages.demo_home.changes.stats.${stat}.label`) }}</span>
        </li>
      </ul>

      <figure class="demo-home-changes__quote">
        <blockquote class="demo-home-changes__text">{{ t("pages.demo_home.changes.quote.text") }}</blockquote>

        <figcaption class="demo-home-changes__author">
          <span class="demo-home-changes__avatar">
            <VcImage src="demo-home-quote-avatar.jpg" alt="" lazy class="demo-home-changes__photo" />
          </span>

          <span class="demo-home-changes__name">{{ t("pages.demo_home.changes.quote.name") }}</span>

          <span class="demo-home-changes__role">{{ t("pages.demo_home.changes.quote.role") }}</span>
        </figcaption>
      </figure>
    </div>
  </DemoHomePlate>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { useComponentId } from "@/ui-kit/composables";
import DemoHomeHeading from "./demo-home-heading.vue";
import DemoHomePlate from "./demo-home-plate.vue";

const STATS = ["reorder", "trail", "prices", "calls"] as const;

const { t } = useI18n();

const titleId = useComponentId("demo-home-changes");
</script>

<style lang="scss">
@use "@/shared/demo-home/styles/demo-home-mixins" as *;

.demo-home-changes {
  &__grid {
    @apply grid gap-7;

    @media (width >= theme("screens.lg")) {
      @apply grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)];
    }
  }

  &__stats {
    @apply grid gap-6;

    @media (width >= theme("screens.sm")) {
      @apply grid-cols-2;
    }
  }

  &__stat {
    @apply flex flex-col rounded-[--vc-radius] border border-neutral-200 p-[1.375rem];
  }

  &__value {
    @apply mb-2 font-heading text-2xl font-black leading-none text-primary-500;

    @media (width >= theme("screens.sm")) {
      @apply text-[2.125rem];
    }
  }

  &__label {
    @apply text-sm text-neutral-700;
  }

  &__quote {
    @include demo-home-ink;

    @apply flex flex-col gap-4.5 rounded-[--vc-radius] p-5;

    @media (width >= theme("screens.sm")) {
      @apply p-8;
    }
  }

  &__text {
    @apply font-heading text-[1.375rem] font-bold leading-7;
  }

  &__author {
    @apply mt-auto grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3;
  }

  &__avatar {
    @apply row-span-2 size-[3.75rem] overflow-hidden rounded-full border-2 border-current;
  }

  &__photo {
    --vc-image-object-fit: cover;

    @apply size-full;
  }

  &__name {
    @apply self-end text-sm font-bold leading-[1.375rem];
  }

  &__role {
    @apply self-start text-xs leading-[1.1875rem] opacity-60;
  }
}
</style>
