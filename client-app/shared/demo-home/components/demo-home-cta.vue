<template>
  <DemoHomePlate tone="ink" class="demo-home-cta" :aria-labelledby="titleId">
    <div class="demo-home-cta__body">
      <div class="demo-home-cta__copy">
        <VcTypography :id="titleId" tag="h2" text-transform="none" class="demo-home-cta__title">
          {{ t("pages.demo_home.cta.title") }}
        </VcTypography>

        <p class="demo-home-cta__text">{{ t("pages.demo_home.cta.text") }}</p>
      </div>

      <div class="demo-home-cta__actions">
        <VcButton
          v-if="!isAuthenticated"
          :to="{ name: 'SignUp' }"
          class="demo-home-cta__action demo-home-cta__action--sign-up"
        >
          {{ t("pages.demo_home.cta.become_customer") }}
        </VcButton>

        <!-- No sales contact page yet: "Talk to sales" opens the catalog, as in the design. -->
        <VcButton :to="ROUTES.CATALOG.PATH" variant="tonal" class="demo-home-cta__action demo-home-cta__action--sales">
          {{ t("pages.demo_home.cta.talk_to_sales") }}
        </VcButton>
      </div>
    </div>
  </DemoHomePlate>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { ROUTES } from "@/router/routes/constants";
import { useUser } from "@/shared/account/composables/useUser";
import { useComponentId } from "@/ui-kit/composables";
import DemoHomePlate from "./demo-home-plate.vue";

const { t } = useI18n();

const titleId = useComponentId("demo-home-cta");

const { isAuthenticated } = useUser();
</script>

<style lang="scss">
@use "@/shared/demo-home/styles/demo-home-mixins" as *;

.demo-home-cta {
  &__body {
    // On the ink plate the focus ring takes the plate's text colour.
    --vc-focus-ring-color: theme("colors.additional.50");

    @apply grid gap-y-5;

    @media (width >= theme("screens.lg")) {
      @apply grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8;
    }
  }

  &__title {
    @include demo-home-title;

    @apply max-w-[17rem];

    @media (width >= theme("screens.lg")) {
      @apply max-w-[19.5rem];
    }
  }

  &__text {
    @apply mt-2.5 max-w-[25.5rem] text-base;
  }

  // The second button is an outline in the plate's own colour.
  &__actions {
    --vc-button-tonal-primary-bg: transparent;
    --vc-button-tonal-primary-border: color-mix(in srgb, currentColor 40%, transparent);
    --vc-button-tonal-primary-text: currentColor;

    @apply flex flex-col gap-3;

    @media (width >= theme("screens.lg")) {
      @apply flex-row flex-wrap;
    }
  }

  // The kit darkens the hover with black, which does not show on the ink plate.
  &__action:hover {
    --vc-button-tonal-primary-bg: color-mix(in srgb, currentColor 12%, transparent);
  }
}
</style>
