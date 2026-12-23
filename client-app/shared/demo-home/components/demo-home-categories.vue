<template>
  <DemoHomePlate v-if="loading || tiles.length" class="demo-home-categories" :aria-labelledby="titleId">
    <DemoHomeHeading
      :eyebrow="t('pages.demo_home.categories.eyebrow')"
      :title="t('pages.demo_home.categories.title')"
      :title-id="titleId"
      :to="ROUTES.CATALOG.PATH"
      :link-text="t('pages.demo_home.categories.all_categories')"
    />

    <ul v-if="tiles.length" class="demo-home-categories__grid">
      <DemoHomeCategoryTile
        v-for="tile in tiles"
        :key="tile.category.id"
        :category="tile.category"
        :tone="tile.tone"
        :xl="tile.xl"
        :art="tile.art"
        :eyebrow="tile.eyebrow"
        :meta="tile.meta"
        class="demo-home-categories__tile"
        :class="{ 'demo-home-categories__tile--xl': tile.xl }"
      />
    </ul>
  </DemoHomePlate>
</template>

<script setup lang="ts">
import { computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { ROUTES } from "@/router/routes/constants";
import { useDemoHomeCategories } from "@/shared/demo-home/composables/useDemoHomeCategories";
import { useComponentId } from "@/ui-kit/composables";
import DemoHomeCategoryTile from "./demo-home-category-tile.vue";
import DemoHomeHeading from "./demo-home-heading.vue";
import DemoHomePlate from "./demo-home-plate.vue";
import type { DemoHomeCategoryToneType } from "@/shared/demo-home/types";

// The demo catalog's categories get their picture; any other catalog fills the same tiles without one.
const ARTS: ReadonlyMap<string, string> = new Map([
  ["consumer-electronics", "demo-home-category-consumer-electronics.webp"],
  ["phones-and-accessories", "demo-home-category-phones-and-accessories.webp"],
  ["homes", "demo-home-category-homes.webp"],
  ["home-appliances", "demo-home-category-home-appliances.webp"],
  ["printers", "demo-home-category-printers.webp"],
  ["kitchen-supplies", "demo-home-category-kitchen-supplies.webp"],
  ["products-with-options", "demo-home-category-products-with-options.webp"],
]);

const TONES: readonly DemoHomeCategoryToneType[] = ["sand", "ink", "taupe", "slate", "gold", "sand-light", "cocoa"];
const XL_COUNT = 2;

const { t, te } = useI18n();

const titleId = useComponentId("demo-home-categories");

const { loading, categories, fetchCategories } = useDemoHomeCategories({
  slugs: [...ARTS.keys()],
  count: TONES.length,
});

function tileText(slug: string, part: "eyebrow" | "meta"): string | undefined {
  const key = `pages.demo_home.categories.tiles.${slug.replaceAll("-", "_")}.${part}`;

  return slug && te(key) ? t(key) : undefined;
}

const tiles = computed(() =>
  categories.value.map((category, index) => {
    const slug = category.slug ?? "";

    return {
      category,
      tone: TONES[index],
      xl: index < XL_COUNT,
      art: ARTS.get(slug),
      eyebrow: tileText(slug, "eyebrow"),
      meta: tileText(slug, "meta"),
    };
  }),
);

onMounted(fetchCategories);
</script>

<style lang="scss">
.demo-home-categories {
  &__grid {
    @apply grid grid-cols-2 gap-3;

    @media (width >= theme("screens.sm")) {
      @apply gap-6;
    }

    @media (width >= theme("screens.lg")) {
      // The two big tiles stand two rows high; the rest fill the third column, then a row of their own.
      @apply auto-rows-[minmax(11.875rem,auto)] grid-cols-3;
    }
  }

  // A square takes its height from its width: a min-height here would widen it past its column. Stretched, the
  // tiles of a row keep one height when one of them grows for its text.
  &__tile {
    @apply aspect-square place-self-stretch;

    @media (width >= theme("screens.sm")) {
      @apply aspect-[16/11];
    }

    &--xl,
    &:last-child:nth-child(odd) {
      @apply col-span-2 aspect-auto min-h-[11.875rem];
    }

    &--xl {
      @apply min-h-[13.5rem];

      @media (width >= theme("screens.sm")) {
        @apply min-h-[11.875rem];
      }
    }

    @media (width >= theme("screens.lg")) {
      &,
      &:last-child:nth-child(odd) {
        @apply col-span-1 aspect-auto;
      }

      &--xl {
        @apply row-span-2;
      }
    }
  }
}
</style>
