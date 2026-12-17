<template>
  <div ref="demoPageAnchor" class="demo-landing">
    <div class="demo-landing__header">
      <VcTypography tag="h1" class="demo-landing__title">
        {{ $t("pages.demo_landing.header") }}
      </VcTypography>
    </div>

    <div class="demo-landing__section demo-landing__section--intro">
      <div class="demo-landing__container demo-landing__container--wide">
        <div class="demo-landing__intro">
          <div class="demo-landing__intro-content">
            <div class="demo-landing__intro-title">
              {{ $t("pages.demo_landing.primary_block.primary_text") }}
            </div>

            <div class="demo-landing__intro-text">
              {{ $t("pages.demo_landing.primary_block.secondary_text") }}
            </div>

            <div class="demo-landing__buttons demo-landing__buttons--intro">
              <VcButton
                class="demo-landing__button"
                external-link="https://virtocommerce.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ $t("pages.demo_landing.primary_block.first_button") }}
              </VcButton>

              <VcButton class="demo-landing__button" external-link="https://virtocommerce.com">
                {{ $t("pages.demo_landing.primary_block.second_button") }}
              </VcButton>
            </div>
          </div>

          <div class="demo-landing__intro-media">
            <VcImage src="note.webp" :alt="$t('pages.demo_landing.primary_block.image_alt')" />
          </div>
        </div>
      </div>
    </div>

    <div class="demo-landing__section demo-landing__section--light">
      <div class="demo-landing__container demo-landing__container--narrow">
        <div class="demo-landing__promo-title">
          {{ $t("pages.demo_landing.secondary_block.primary_text") }}
        </div>

        <div class="demo-landing__promo-text">
          {{ $t("pages.demo_landing.secondary_block.secondary_text") }}
        </div>
      </div>
    </div>

    <div class="demo-landing__section">
      <div class="demo-landing__container">
        <div class="demo-landing__features-title">
          {{ $t("pages.demo_landing.features_block.primary_text") }}
        </div>

        <div class="demo-landing__promo-text">
          {{ $t("pages.demo_landing.features_block.secondary_text") }}
        </div>

        <div class="demo-landing__features">
          <div v-for="feature in FEATURES" :key="feature.image" class="demo-landing__feature">
            <VcImage :src="feature.image" class="demo-landing__feature-image" lazy />

            <div class="demo-landing__feature-title">
              {{ $t(feature.title) }}
            </div>

            <div class="demo-landing__feature-text">
              {{ $t(feature.text) }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="demo-landing__section demo-landing__section--dark">
      <div class="demo-landing__container">
        <div class="demo-landing__booking">
          <div class="demo-landing__booking-message">
            {{ $t("pages.demo_landing.booking_block.message") }}
          </div>

          <div class="demo-landing__buttons demo-landing__buttons--booking">
            <VcButton class="demo-landing__button" external-link="https://virtocommerce.com">
              {{ $t("pages.demo_landing.booking_block.first_button") }}
            </VcButton>

            <VcButton class="demo-landing__button" external-link="https://virtocommerce.com">
              {{ $t("pages.demo_landing.booking_block.second_button") }}
            </VcButton>
          </div>
        </div>
      </div>
    </div>

    <div class="demo-landing__section">
      <div class="demo-landing__container">
        <VcTypography tag="h2" variant="h1" class="demo-landing__products-title">
          {{ $t("pages.demo_landing.products_block.title") }}
        </VcTypography>

        <div class="demo-landing__products-text">
          {{ $t("pages.demo_landing.products_block.message") }}
        </div>

        <VcProductsGrid
          :columns="{
            default: 1,
            xs: 2,
            sm: 2,
            md: 3,
            lg: 4,
            xl: 4,
            '2xl': 4,
          }"
        >
          <ProductCard v-for="(item, index) in products" :key="index" :product="item" lazy />
        </VcProductsGrid>
      </div>
    </div>

    <div class="demo-landing__section demo-landing__section--light">
      <div class="demo-landing__container demo-landing__container--narrow">
        <div class="demo-landing__promo-title">
          {{ $t("pages.demo_landing.after_products_block.primary_text") }}
        </div>

        <div class="demo-landing__promo-text">
          {{ $t("pages.demo_landing.after_products_block.secondary_text") }}
        </div>
      </div>
    </div>

    <div class="demo-landing__section">
      <div class="demo-landing__container demo-landing__container--narrow">
        <div class="demo-landing__subscription-title">
          {{ $t("pages.demo_landing.subscription_block.primary_text") }}
        </div>

        <div class="demo-landing__subscription-text">
          {{ $t("pages.demo_landing.subscription_block.secondary_text") }}
        </div>

        <VcInput
          class="demo-landing__subscription-input"
          :placeholder="$t('pages.demo_landing.subscription_block.input_placeholder')"
        />

        <div class="demo-landing__subscription-footer">
          <div class="demo-landing__subscription-agreement">
            <VcCheckbox class="demo-landing__subscription-checkbox">
              {{ $t("pages.demo_landing.subscription_block.agreement_checkbox_label") }}

              <router-link class="demo-landing__subscription-link" to="/terms">
                {{ $t("pages.demo_landing.subscription_block.terms_and_policy_link") }}
              </router-link>
            </VcCheckbox>
          </div>

          <VcButton class="demo-landing__subscription-button">
            {{ $t("pages.demo_landing.subscription_block.submit_button") }}
          </VcButton>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useSeoMeta } from "@unhead/vue";
import { useElementVisibility } from "@vueuse/core";
import { onMounted, shallowRef } from "vue";
import { useI18n } from "vue-i18n";
import { useBreadcrumbs, usePageTitle } from "@/core/composables";
import { ProductCard, useProducts } from "@/shared/catalog";

const FEATURES = [
  {
    image: "feat-1.svg",
    title: "pages.demo_landing.features_block.feature_1.title",
    text: "pages.demo_landing.features_block.feature_1.text",
  },
  {
    image: "feat-2.svg",
    title: "pages.demo_landing.features_block.feature_2.title",
    text: "pages.demo_landing.features_block.feature_2.text",
  },
  {
    image: "feat-3.svg",
    title: "pages.demo_landing.features_block.feature_3.title",
    text: "pages.demo_landing.features_block.feature_3.text",
  },
] as const;

const { t } = useI18n();
const { products, fetchProducts } = useProducts();
const { title: pageTitle } = usePageTitle(t("pages.demo_landing.meta.title"));

const demoPageAnchor = shallowRef<HTMLElement | null>(null);
const demoPageAnchorIsVisible = useElementVisibility(demoPageAnchor);

useSeoMeta({
  title: () => (demoPageAnchorIsVisible.value ? pageTitle.value : undefined),
});

useBreadcrumbs([{ title: t("shared.layout.footer.demo_landing_link") }]);

onMounted(async () => {
  await fetchProducts({
    itemsPerPage: 4,
    keyword: "printer",
  });
});
</script>

<style lang="scss">
.demo-landing {
  @apply pt-7;

  &__header {
    @apply mx-auto w-full max-w-screen-2xl px-5 pb-5;

    @media (width >= theme("screens.md")) {
      @apply px-12;
    }

    @media (width >= theme("screens.lg")) {
      @apply pb-10;
    }
  }

  &__title {
    --vc-typography-text-transform: none;
  }

  &__section {
    @apply bg-neutral-100 py-10;

    @media (width >= theme("screens.lg")) {
      @apply py-24;
    }

    &--intro {
      @apply pb-16 pt-6;

      @media (width >= theme("screens.lg")) {
        @apply py-24;
      }
    }

    &--light {
      @apply bg-additional-50;
    }

    &--dark {
      @apply bg-neutral-800;
    }
  }

  &__container {
    @apply mx-auto w-full max-w-screen-xl px-5;

    @media (width >= theme("screens.md")) {
      @apply px-12;
    }

    &--wide {
      @apply max-w-screen-2xl;
    }

    &--narrow {
      @apply px-14;

      // Restates the padding over the base container's `md` step.
      @media (width >= theme("screens.md")) {
        @apply px-14;
      }

      @media (width >= theme("screens.lg")) {
        @apply px-32;
      }
    }
  }

  &__intro {
    @apply grid grid-cols-1 items-center gap-x-20 gap-y-10;

    @media (width >= theme("screens.lg")) {
      @apply grid-cols-2;
    }
  }

  &__intro-content {
    @apply order-2;

    @media (width >= theme("screens.lg")) {
      @apply order-1;
    }
  }

  &__intro-title {
    @apply mb-4 text-2xl font-bold;

    @media (width >= theme("screens.lg")) {
      @apply text-5xl;
    }
  }

  &__intro-text {
    @apply text-lg;
  }

  &__intro-media {
    @apply order-1 aspect-video rounded bg-neutral-200;

    @media (width >= theme("screens.lg")) {
      @apply order-2;
    }
  }

  &__buttons {
    @apply flex gap-6;

    &--intro {
      @apply mt-6;

      @media (width >= theme("screens.lg")) {
        @apply mt-14;
      }
    }

    &--booking {
      @apply mt-10 w-full justify-center;
    }
  }

  &__button {
    @apply flex-1;

    @media (width >= theme("screens.lg")) {
      @apply flex-none;
    }
  }

  &__promo-title {
    @apply mb-6 text-center text-2xl font-bold;

    @media (width >= theme("screens.lg")) {
      @apply text-4xl;
    }
  }

  &__promo-text {
    @apply text-center text-base;
  }

  &__features-title {
    @apply mb-6 text-center text-2xl font-bold;

    @media (width >= theme("screens.lg")) {
      @apply text-5xl;
    }
  }

  &__features {
    @apply mt-16 grid grid-cols-1 items-center gap-x-20 gap-y-10 px-8;

    @media (width >= theme("screens.lg")) {
      @apply grid-cols-3 px-0;
    }
  }

  &__feature {
    @apply text-center;
  }

  &__feature-image {
    @apply mx-auto mb-9 h-24;
  }

  &__feature-title {
    @apply mb-3 text-2xl font-bold uppercase;
  }

  &__feature-text {
    @apply text-sm;
  }

  &__booking {
    @apply flex flex-col items-center justify-between;

    @media (width >= theme("screens.lg")) {
      @apply block;
    }
  }

  &__booking-message {
    @apply text-center text-2xl font-bold text-additional-50;

    @media (width >= theme("screens.lg")) {
      @apply text-3xl;
    }
  }

  &__products-title {
    --vc-typography-text-transform: none;

    @apply mb-2 text-center;

    @media (width >= theme("screens.lg")) {
      @apply mb-4;
    }
  }

  &__products-text {
    @apply mb-10 text-center;

    @media (width >= theme("screens.lg")) {
      @apply text-lg;
    }
  }

  &__subscription-title {
    @apply mb-4 text-center text-2xl font-bold;

    @media (width >= theme("screens.lg")) {
      @apply text-4xl;
    }
  }

  &__subscription-text {
    @apply mb-8 text-center text-lg font-bold;
  }

  &__subscription-input {
    @apply mx-auto max-w-lg;
  }

  &__subscription-footer {
    @apply text-center;
  }

  &__subscription-agreement {
    @apply mt-4;
  }

  &__subscription-checkbox {
    @apply inline-flex;
  }

  &__subscription-link {
    @apply text-[--link-color] hover:text-[--link-hover-color];
  }

  &__subscription-button {
    @apply mt-10;
  }
}
</style>
