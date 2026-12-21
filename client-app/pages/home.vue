<template>
  <div ref="homePageAnchor" class="home">
    <LoginFormSection />

    <!-- Main content -->
    <section class="home__features">
      <VcTypography tag="h2" text-transform="none" variant="h1" align="center">
        {{ $t("pages.home.feature_descriptions_block.title") }}
      </VcTypography>

      <div class="home__feature-list">
        <div
          v-for="(feature, index) in FEATURES"
          :key="feature.icon"
          class="home__feature"
          :class="{ 'home__feature--offset': index % 2 === 0 }"
        >
          <div class="home__feature-image">
            <VcCompositeShape :icon="feature.icon" :img="feature.img" :alt="$t(feature.title)" />
          </div>

          <div class="home__feature-title">
            {{ $t(feature.title) }}
          </div>
        </div>
      </div>
    </section>

    <!-- CTA -->
    <section class="home__cta">
      <div class="home__cta-container">
        <h2 class="home__cta-title">
          {{ $t("pages.home.subscription_block.subscribe_now") }}
        </h2>

        <div v-html-safe="$t('pages.home.subscription_block.info_message')" class="home__cta-text" />

        <div class="home__cta-form">
          <VcInput
            :placeholder="$t('pages.home.subscription_block.email_placeholder')"
            class="home__cta-input"
            no-border
          />

          <VcButton variant="outline" min-width="8rem" class="home__cta-button">
            {{ $t("pages.home.subscription_block.subscribe_button") }}
          </VcButton>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { useSeoMeta } from "@unhead/vue";
import { useElementVisibility } from "@vueuse/core";
import { shallowRef } from "vue";
import { useI18n } from "vue-i18n";
import { usePageTitle } from "@/core/composables/usePageTitle";
import { useSeoKeywords } from "@/core/composables/useSeoKeywords";
import { LoginFormSection } from "@/shared/layout";

const FEATURES = [
  { icon: "outline-case", img: "sign-in.jpg", title: "pages.home.feature_descriptions_block.feature_1" },
  { icon: "outline-payments", img: "boxes.jpg", title: "pages.home.feature_descriptions_block.feature_2" },
  { icon: "outline-products", img: "statuses.jpg", title: "pages.home.feature_descriptions_block.feature_3" },
  { icon: "outline-document", img: "tax.jpg", title: "pages.home.feature_descriptions_block.feature_4" },
] as const;

const { t } = useI18n();

const homePageAnchor = shallowRef<HTMLElement | null>(null);
const homePageAnchorIsVisible = useElementVisibility(homePageAnchor);

const { title: pageTitle } = usePageTitle(t("pages.home.meta.title"));

useSeoMeta({
  title: () => (homePageAnchorIsVisible.value ? pageTitle.value : undefined),
  description: () => (homePageAnchorIsVisible.value ? t("pages.home.meta.description") : undefined),
  ogUrl: () => (homePageAnchorIsVisible.value ? window.location.toString() : undefined),
  ogTitle: () => (homePageAnchorIsVisible.value ? t("pages.home.meta.title") : undefined),
  ogDescription: () => (homePageAnchorIsVisible.value ? t("pages.home.meta.description") : undefined),
  ogType: () => (homePageAnchorIsVisible.value ? "website" : undefined),
});

useSeoKeywords(() => (homePageAnchorIsVisible.value ? t("pages.home.meta.keywords") : undefined));
</script>

<style lang="scss">
// Colours stay out of the template: a utility would beat the dark rules in dark/pages/home.scss.
.home {
  &__features {
    @apply container mx-auto px-6 pb-40 pt-32;

    @media (width >= theme("screens.md")) {
      @apply px-12;
    }
  }

  &__feature-list {
    @apply mx-auto mt-24 flex flex-wrap justify-between;
  }

  &__feature {
    @apply mb-24 w-full;

    @media (width >= theme("screens.md")) {
      @apply mb-0 w-1/2;
    }

    @media (width >= theme("screens.lg")) {
      @apply w-1/4;
    }

    &--offset {
      @media (width >= theme("screens.md")) {
        @apply mt-44;
      }
    }
  }

  &__feature-image {
    @apply flex justify-center;
  }

  &__feature-title {
    @apply mt-5 px-8 text-center text-2xl font-bold;

    @media (width >= theme("screens.md")) {
      @apply text-xl;
    }
  }

  &__cta {
    @apply bg-primary py-6;

    @media (width >= theme("screens.lg")) {
      @apply py-10;
    }
  }

  &__cta-container {
    @apply container mx-auto flex flex-col items-center gap-y-2 px-6;

    @media (width >= theme("screens.md")) {
      @apply px-12;
    }

    @media (width >= theme("screens.lg")) {
      @apply flex-row gap-x-10;
    }
  }

  &__cta-title {
    @apply whitespace-nowrap text-3xl font-black uppercase text-additional-50;
  }

  // In the row the text and the form keep the column's 0.5rem offset from the top.
  &__cta-text {
    @apply max-w-max text-base leading-tight text-additional-50;

    @media (width >= theme("screens.lg")) {
      @apply mt-2 max-w-min;
    }
  }

  &__cta-form {
    @apply flex w-full grow gap-x-6;

    @media (width >= theme("screens.lg")) {
      @apply mt-2;
    }
  }

  &__cta-input {
    @apply grow;
  }

  &__cta-button {
    @apply shadow-md;
  }
}
</style>
