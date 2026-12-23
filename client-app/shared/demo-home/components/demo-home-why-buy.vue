<template>
  <DemoHomePlate class="demo-home-why-buy" :aria-labelledby="titleId">
    <DemoHomeHeading
      :eyebrow="t('pages.demo_home.why_buy.eyebrow')"
      :title="t('pages.demo_home.why_buy.title')"
      :title-id="titleId"
    />

    <div class="demo-home-why-buy__grid">
      <div class="demo-home-why-buy__column">
        <DemoHomeWhyBuyCard
          tone="primary"
          large
          :title="t('pages.demo_home.why_buy.cards.stock.title')"
          :text="t('pages.demo_home.why_buy.cards.stock.text')"
          class="demo-home-why-buy__card"
        />

        <div class="demo-home-why-buy__media">
          <VcImage src="demo-home-why-buy-stock.webp" alt="" lazy class="demo-home-why-buy__image" />
        </div>
      </div>

      <div class="demo-home-why-buy__row demo-home-why-buy__row--narrow">
        <div class="demo-home-why-buy__media">
          <VcImage src="demo-home-why-buy-pricing.webp" alt="" lazy class="demo-home-why-buy__image" />
        </div>

        <DemoHomeWhyBuyCard
          tone="neutral"
          :title="t('pages.demo_home.why_buy.cards.pricing.title')"
          :text="t('pages.demo_home.why_buy.cards.pricing.text')"
          class="demo-home-why-buy__card"
        />
      </div>

      <div class="demo-home-why-buy__row demo-home-why-buy__row--wide">
        <DemoHomeWhyBuyCard
          tone="ink"
          :title="t('pages.demo_home.why_buy.cards.fulfillment.title')"
          :text="t('pages.demo_home.why_buy.cards.fulfillment.text')"
          class="demo-home-why-buy__card"
        />

        <div class="demo-home-why-buy__media">
          <VcImage src="demo-home-why-buy-warehouse.webp" alt="" lazy class="demo-home-why-buy__image" />
        </div>
      </div>
    </div>
  </DemoHomePlate>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { useComponentId } from "@/ui-kit/composables";
import DemoHomeHeading from "./demo-home-heading.vue";
import DemoHomePlate from "./demo-home-plate.vue";
import DemoHomeWhyBuyCard from "./demo-home-why-buy-card.vue";

const { t } = useI18n();

const titleId = useComponentId("demo-home-why-buy");
</script>

<style lang="scss">
@use "@/shared/demo-home/styles/demo-home-mixins" as *;

.demo-home-why-buy {
  $column: "";
  $row: "";
  $narrow-row: "";

  // Below `sm` everything stacks; up to `lg` the column and the narrow row share a line over the wide row; from
  // `lg` the column runs down the side of both rows.
  &__grid {
    @include demo-home-gutter;

    @apply grid;

    @media (width >= theme("screens.sm")) {
      @apply grid-cols-[minmax(0,2fr)_minmax(0,1fr)];
    }

    @media (width >= theme("screens.lg")) {
      @apply grid-cols-[minmax(0,374.667fr)_minmax(0,742fr)];
    }
  }

  &__column {
    $column: &;

    @include demo-home-gutter;

    @apply flex flex-col;

    @media (width >= theme("screens.lg")) {
      @apply row-span-2;
    }
  }

  // Below `sm` a row is its card alone.
  &__row {
    $row: &;

    @include demo-home-gutter;

    @apply flex flex-col;

    @media (width >= theme("screens.sm")) {
      @apply min-h-[16.25rem] flex-row;
    }

    // Up to `lg` the narrow row sits next to the column: its picture stacks over its card.
    &--narrow {
      $narrow-row: &;

      @media (width >= theme("screens.sm")) and (width < theme("screens.lg")) {
        @apply flex-col;
      }
    }

    &--wide {
      @media (width >= theme("screens.sm")) {
        @apply col-span-2;
      }

      @media (width >= theme("screens.lg")) {
        @apply col-span-1;
      }
    }
  }

  &__card {
    #{$column} > & {
      @apply grow;
    }

    #{$row} > & {
      @apply order-first;

      @media (width >= theme("screens.sm")) {
        @apply order-none w-[clamp(15rem,23%,21.25rem)] shrink-0;
      }
    }

    #{$narrow-row} > & {
      @media (width >= theme("screens.sm")) and (width < theme("screens.lg")) {
        @apply w-auto;
      }
    }
  }

  &__media {
    @apply relative h-[11.25rem] overflow-hidden rounded-[--vc-radius] bg-neutral-100;

    @media (width >= theme("screens.sm")) {
      @apply h-60;
    }

    #{$row} > & {
      @apply hidden;

      @media (width >= theme("screens.sm")) {
        @apply block h-auto flex-1;
      }
    }

    #{$narrow-row} > & {
      @media (width >= theme("screens.sm")) and (width < theme("screens.lg")) {
        @apply aspect-square flex-none;
      }
    }

    #{$column} > & {
      @media (width >= theme("screens.lg")) {
        @apply h-[21.25rem] flex-none;
      }
    }
  }

  &__image {
    --vc-image-object-fit: cover;

    @apply absolute inset-0 size-full;
  }
}
</style>
