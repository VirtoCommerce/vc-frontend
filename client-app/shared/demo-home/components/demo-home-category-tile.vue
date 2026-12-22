<template>
  <li
    :class="[
      'demo-home-category-tile',
      `demo-home-category-tile--${tone}`,
      { 'demo-home-category-tile--xl': xl, 'demo-home-category-tile--with-art': art },
    ]"
  >
    <span v-if="art" class="demo-home-category-tile__art">
      <span class="demo-home-category-tile__frame">
        <VcImage :src="art" alt="" lazy class="demo-home-category-tile__picture" />
      </span>
    </span>

    <p v-if="eyebrow" class="demo-home-category-tile__eyebrow">{{ eyebrow }}</p>

    <h3 class="demo-home-category-tile__name">
      <RouterLink :to="getCategoryRoute(category)" class="demo-home-category-tile__link">
        {{ category.name }}
      </RouterLink>
    </h3>

    <p v-if="meta" class="demo-home-category-tile__meta">{{ meta }}</p>

    <ul v-if="chips.length" class="demo-home-category-tile__chips">
      <li v-for="chip in chips" :key="chip.id">
        <RouterLink :to="getCategoryRoute(chip)" class="demo-home-category-tile__chip">{{ chip.name }}</RouterLink>
      </li>
    </ul>
  </li>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { getCategoryRoute } from "@/core/utilities/categories";
import type { Category } from "@/core/api/graphql/types";
import type { DemoHomeCategoryToneType } from "@/shared/demo-home/types";

interface IProps {
  category: Category;
  tone: DemoHomeCategoryToneType;
  xl?: boolean;
  art?: string;
  eyebrow?: string;
  meta?: string;
}

const props = defineProps<IProps>();

const chips = computed(() => (props.category.childCategories ?? []).slice(0, props.xl ? 4 : 3));
</script>

<style lang="scss">
@use "@/ui-kit/styles/focus-ring" as *;
@use "@/shared/demo-home/styles/demo-home-mixins" as *;

// The picture keeps a corner of the grid to itself, beside the text or under it, so no text runs under it; a long
// name or more chips make the tile taller instead.
// The corner's width is the plate's size less the corner's reach into the padding, one value per breakpoint step,
// so the plate is the same on every tile of a kind.
@mixin art-beside($text-min, $art-max, $gap, $text-at: end) {
  grid-template-columns: minmax($text-min, 1fr) minmax(0, $art-max);
  column-gap: $gap;

  @if $text-at == end {
    grid-template-rows: minmax(0, 1fr) auto auto auto auto;
    grid-template-areas: ". art" "eyebrow art" "name art" "meta art" "chips art";
  } @else {
    grid-template-rows: auto auto auto auto minmax(0, 1fr);
    grid-template-areas: "eyebrow art" "name art" "meta art" "chips art" ". art";
  }
}

@mixin art-under($corner) {
  grid-template-columns: minmax(0, 1fr) $corner;
  grid-template-rows: auto auto auto auto 0.5rem minmax($corner, 1fr);
  grid-template-areas: "eyebrow eyebrow" "name name" "meta meta" "chips chips" ". ." ". art";
  column-gap: 0;
}

// A wide tile on a phone: the picture beside the eyebrow and name, the meta and chips under both.
@mixin art-by-name {
  grid-template-columns: minmax(8rem, 1fr) minmax(0, 7rem);
  grid-template-rows: minmax(0, 1fr) auto auto auto auto;
  grid-template-areas: ". art" "eyebrow art" "name art" "meta meta" "chips chips";
  column-gap: 1.25rem;
}

// The grid sets a tile's size (demo-home-categories.vue); a tone sets its colours.
.demo-home-category-tile {
  $self: &;
  $xl: "";
  $with-art: "";
  $small: "";

  --demo-home-category-tile-color: var(--color-neutral-950);
  --demo-home-category-tile-eyebrow-color: var(--color-primary-700);
  --demo-home-category-tile-name-color: var(--color-secondary-900);
  --demo-home-category-tile-chip-fill: 6%;
  --demo-home-category-tile-chip-line: 8%;

  @apply relative isolate grid grid-cols-[minmax(0,1fr)] content-start overflow-clip rounded-[--vc-radius] p-4;

  grid-template-areas: "eyebrow" "name" "meta" "chips";
  color: var(--demo-home-category-tile-color);
  background-color: var(--demo-home-category-tile-bg);

  @media (width >= theme("screens.sm")) {
    @apply p-6;
  }

  @media (width >= theme("screens.lg")) {
    @apply content-end;
  }

  @media (prefers-reduced-motion: no-preference) {
    @apply transition-[transform,box-shadow] duration-200;
  }

  &:hover {
    @apply -translate-y-[3px] shadow-md;
  }

  &--xl {
    $xl: &;

    @apply p-[1.375rem];

    @media (width >= theme("screens.sm")) {
      @apply p-8;
    }
  }

  &:not(#{$xl}) {
    $small: &;
  }

  // Plates of 5, 5.5, 7, 6.25 and 9.25rem on a small tile.
  &--with-art {
    $with-art: &;

    @include art-under(4.75rem);

    @media (width >= theme("screens.sm")) {
      @include art-under(5rem);
    }

    @media (width >= theme("screens.md")) {
      @include art-under(6.5rem);
    }

    @media (width >= theme("screens.lg")) {
      @include art-beside(8rem, 5.75rem, 0.75rem);
    }

    @media (width >= theme("screens.xl")) {
      @include art-beside(8rem, 8.75rem, 0.75rem);
    }
  }

  // Plates of 7, 12, 6.25 and 10rem on a big tile; from 1280 to about 1430 the name's column comes first and the
  // plate is smaller.
  &--xl#{$with-art} {
    @media (width < theme("screens.sm")) {
      @include art-by-name;
    }

    @media (width >= theme("screens.sm")) and (width < theme("screens.lg")) {
      @include art-beside(10rem, 11.5rem, 0.75rem, start);
    }

    @media (width >= theme("screens.lg")) and (width < theme("screens.xl")) {
      @include art-under(5.75rem);
    }

    @media (width >= theme("screens.xl")) {
      @include art-beside(10.5rem, 9.5rem, 0.75rem);
    }
  }

  &--sand {
    --demo-home-category-tile-bg: var(--color-primary-50);
  }

  &--taupe {
    --demo-home-category-tile-bg: var(--color-neutral-100);
  }

  &--accent {
    --demo-home-category-tile-bg: var(--color-secondary-100);
  }

  &--gold {
    --demo-home-category-tile-bg: var(--color-accent-50);
  }

  &--sand-light {
    --demo-home-category-tile-bg: var(--color-primary-100);
  }

  &--cocoa {
    --demo-home-category-tile-bg: var(--color-secondary-50);
  }

  // The header's dark surface, in both themes.
  &--ink {
    --demo-home-category-tile-bg: var(--header-top-bg-color);
    --demo-home-category-tile-color: var(--header-top-text-color);
    --demo-home-category-tile-eyebrow-color: var(--header-top-link-color);
    --demo-home-category-tile-name-color: currentColor;
    --demo-home-category-tile-chip-fill: 22%;
    --demo-home-category-tile-chip-line: 30%;
    --vc-focus-ring-color: var(--demo-home-category-tile-color);
  }

  // The picture's corner reaches into the tile's padding. Sized by its grid area, never by the picture, so the
  // picture cannot stretch the tile.
  &__art {
    @apply pointer-events-none -mb-1 -me-1 grid place-items-end;

    grid-area: art;
    container-type: size;

    @media (width >= theme("screens.sm")) {
      @apply -mb-2 -me-2;
    }

    @media (width >= theme("screens.lg")) {
      #{$small} & {
        @apply -mt-2;
      }
    }

    #{$xl} & {
      @media (width < theme("screens.sm")) {
        @apply m-0 h-28 self-start;
      }
    }
  }

  // A square plate in the corner, as large as the corner's narrow side, which the grid sets.
  &__frame {
    @apply block size-[100cqmin] rounded-[--vc-radius] bg-additional-50 p-2 shadow;

    @media (prefers-reduced-motion: no-preference) {
      @apply transition-transform duration-200;
    }

    #{$self}:hover & {
      @apply -translate-y-0.5 scale-[1.035];
    }
  }

  &__picture {
    --vc-image-object-fit: contain;

    @apply size-full;
  }

  &__eyebrow {
    @include demo-home-eyebrow;

    @apply mb-2;

    grid-area: eyebrow;
    color: var(--demo-home-category-tile-eyebrow-color);
  }

  &__name {
    @apply break-words font-heading text-[1rem] font-bold leading-tight;

    grid-area: name;
    color: var(--demo-home-category-tile-name-color);

    @media (width >= theme("screens.sm")) {
      @apply text-[1.25rem];
    }

    #{$xl} & {
      @apply text-[1.5rem];

      @media (width >= theme("screens.sm")) {
        @apply text-[1.875rem];
      }
    }
  }

  // The name's link covers the whole tile and draws the tile's focus ring; the chips stay clickable above it.
  &__link {
    @apply outline-none after:absolute after:inset-0 after:rounded-[--vc-radius] after:content-[''];

    &:focus-visible::after {
      @include focus-ring($inset: true);
    }
  }

  &__meta {
    @apply mt-2 max-w-[42ch] text-sm font-normal leading-normal;

    grid-area: meta;
  }

  &__chips {
    @apply mt-3 hidden flex-wrap gap-2;

    grid-area: chips;

    #{$xl} & {
      @apply flex;

      @media (width < theme("screens.sm")) {
        @apply mt-3.5 gap-1.5;
      }
    }

    @media (width >= theme("screens.lg")) {
      @apply flex;

      #{$xl} & {
        @apply mt-6;
      }
    }
  }

  &__chip {
    @apply relative z-[1] inline-block rounded-full border px-[0.6875rem] py-[0.3125rem] text-xs leading-[1.458];

    border-color: color-mix(in srgb, currentColor var(--demo-home-category-tile-chip-line), transparent);
    background-color: color-mix(in srgb, currentColor var(--demo-home-category-tile-chip-fill), transparent);

    &:hover {
      @apply underline;
    }

    &:focus-visible {
      @include focus-ring;
    }
  }
}
</style>
