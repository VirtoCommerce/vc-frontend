<template>
  <DemoHomePlate class="demo-home-hero" :aria-labelledby="titleId">
    <div class="demo-home-hero__body">
      <div class="demo-home-hero__copy">
        <p class="demo-home-hero__eyebrow">{{ t("pages.demo_home.hero.eyebrow") }}</p>

        <VcTypography :id="titleId" tag="h1" text-transform="none" class="demo-home-hero__title">
          {{ t("pages.demo_home.hero.title") }}
        </VcTypography>

        <p class="demo-home-hero__lead">{{ t("pages.demo_home.hero.subtitle") }}</p>

        <div class="demo-home-hero__actions">
          <VcButton
            :to="ROUTES.CATALOG.PATH"
            prepend-icon="view-grid"
            icon-variant="solid"
            class="demo-home-hero__action"
          >
            {{ t("pages.demo_home.hero.browse_catalog") }}
          </VcButton>

          <VcButton
            v-if="quotesRoute"
            :to="quotesRoute"
            variant="outline"
            prepend-icon="sparkles"
            class="demo-home-hero__action"
            data-test-id="hero-request-quote-button"
          >
            {{ t("pages.demo_home.hero.request_quote") }}
          </VcButton>
        </div>
      </div>

      <div class="demo-home-hero__media">
        <VcImage src="demo-home-hero.webp" alt="" class="demo-home-hero__image" />

        <DemoHomeHeroLink
          :to="ROUTES.CATALOG.PATH"
          icon="search"
          :title="t('pages.demo_home.hero.notches.search.title')"
          :text="t('pages.demo_home.hero.notches.search.text')"
          class="demo-home-hero__link"
        />

        <DemoHomeHeroLink
          :to="ROUTES.CART.PATH"
          icon="cart"
          tone="ink"
          corner="bottom-left"
          :title="t('pages.demo_home.hero.notches.guest_cart.title')"
          :text="t('pages.demo_home.hero.notches.guest_cart.text')"
          class="demo-home-hero__link"
        />
      </div>
    </div>
  </DemoHomePlate>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { ROUTES } from "@/router/routes/constants";
import { useComponentId } from "@/ui-kit/composables";
import DemoHomeHeroLink from "./demo-home-hero-link.vue";
import DemoHomePlate from "./demo-home-plate.vue";

const { t } = useI18n();

const titleId = useComponentId("demo-home-hero");

// The quotes module adds its page only when it is on.
const quotesRoute = useRouter().hasRoute("Quotes") ? { name: "Quotes" } : undefined;
</script>

<style lang="scss">
@use "@/shared/demo-home/styles/demo-home-mixins" as *;

.demo-home-hero {
  &__body {
    @apply grid gap-y-6;

    @media (width >= theme("screens.sm")) {
      @apply gap-y-8;
    }

    @media (width >= theme("screens.lg")) {
      @apply grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-x-12;
    }
  }

  &__copy {
    @apply self-center;

    @media (width >= theme("screens.sm")) {
      @apply ps-2;
    }
  }

  &__eyebrow {
    @include demo-home-eyebrow;

    @apply mb-2.5;
  }

  &__title {
    --vc-typography-font-size: 2.125rem;
    --vc-typography-line-height: 2.25rem;
    --vc-typography-font-weight: 900;
    --vc-typography-letter-spacing: 0;

    @apply mb-3;

    @media (width >= theme("screens.sm")) {
      --vc-typography-font-size: 3rem;
      --vc-typography-line-height: 3.3125rem;

      @apply mb-4;
    }
  }

  &__lead {
    @apply max-w-[min(30.5rem,100%)] text-[0.9375rem] leading-[1.4375rem] text-neutral-700;

    @media (width >= theme("screens.sm")) {
      @apply max-w-[min(34.5rem,100%)] text-[1.0625rem] leading-[1.625rem];
    }
  }

  &__actions {
    @apply mt-5 flex flex-wrap gap-2.5;

    @media (width >= theme("screens.sm")) {
      @apply mt-7 gap-3;
    }
  }

  &__action {
    @apply grow basis-full;

    @media (width >= theme("screens.sm")) {
      @apply grow-0 basis-auto;
    }
  }

  &__media {
    // The links cover the top-right and bottom-left corners: no radius there, or the picture shows past the notch.
    @apply relative isolate aspect-[1/1.02] min-h-[22.5rem] w-full overflow-hidden rounded-[--vc-radius] rounded-bl-none rounded-tr-none bg-neutral-100;

    @media (width >= theme("screens.sm")) {
      @apply aspect-auto h-[22.5rem];
    }

    @media (width >= theme("screens.lg")) {
      @apply h-auto min-h-[26.25rem];
    }
  }

  &__image {
    --vc-image-object-fit: cover;
    --vc-image-object-position: right top;

    @apply absolute inset-0 size-full;
  }
}
</style>
