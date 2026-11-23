<template>
  <div
    :class="[
      'vc-empty-view',
      `vc-empty-view--size--${size}`,
      `vc-empty-view--tone--${media.tone}`,
      `vc-empty-view--reason--${media.reason}`,
    ]"
  >
    <div class="vc-empty-view__inner">
      <!-- Decorative: whatever the #icon slot renders is hidden from assistive technology. -->
      <div class="vc-empty-view__media" aria-hidden="true">
        <slot name="icon">
          <span class="vc-empty-view__medallion">
            <VcIcon class="vc-empty-view__glyph" :name="media.glyph" variant="outline" />
          </span>

          <span v-if="hasDrawnIcon" class="vc-empty-view__drawn-icon">
            <VcEmptyIcon :name="media.icon" />
          </span>
        </slot>
      </div>

      <div class="vc-empty-view__content">
        <slot>
          <div v-if="text" class="vc-empty-view__text">
            {{ text }}
          </div>

          <div v-if="description" class="vc-empty-view__description">
            {{ description }}
          </div>
        </slot>
      </div>

      <div v-if="$slots.button" class="vc-empty-view__buttons">
        <slot name="button" />
      </div>

      <div v-if="hint" class="vc-empty-view__hint">
        {{ hint }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { resolveEmptyViewMedia } from "@/ui-kit/utilities";

interface IProps {
  /** The title. */
  text?: string;
  /**
   * The line under the title: what will show up here, or what to do next. Not shown at `xs` or when the default slot
   * is used.
   */
  description?: string;
  /** Small text under the actions, e.g. "Error code: 404". */
  hint?: string;
  /**
   * Why the place is empty. Sets the tone; a system reason (no-results, error, no-access, not-found) also sets the
   * glyph and the drawn icon, a content reason takes them from `entity`.
   */
  reason?: VcEmptyViewReasonType;
  /** What is missing: the glyph and the drawn icon of a content reason (no-data, cleared, caught-up, done). */
  entity?: VcEmptyViewEntityType;
  /**
   * `auto` takes sm / md / lg from the width the view is given (< 36rem / < 60rem / wider). Below the md breakpoint an
   * explicit md, lg or xl steps down one size. `xs` is one inline line without the description.
   */
  size?: VcEmptyViewSizeType;
  /**
   * Legacy: kit icon name. A known name maps to an entity; any other name is the glyph of a content reason when
   * `entity` is not set.
   */
  icon?: string;
  /** Legacy: `empty` = no-data, `search` = no-results, `error` = error. `reason` wins. */
  variant?: VcEmptyViewVariantType;
}

const props = withDefaults(defineProps<IProps>(), {
  size: "auto",
});

const SIZES_WITH_DRAWN_ICON = new Set<VcEmptyViewSizeType>(["auto", "lg", "xl"]);

const media = computed(() =>
  resolveEmptyViewMedia({ reason: props.reason, entity: props.entity, variant: props.variant, icon: props.icon }),
);

const hasDrawnIcon = computed(() => SIZES_WITH_DRAWN_ICON.has(props.size));
</script>

<style lang="scss">
// Size steps (Figma "Empty-state system", card 03). sm is the base; `auto` reads the width it is given through a
// container query; below md the explicit md / lg / xl step down one size.
@mixin vc-empty-view-step($step) {
  @if $step == xs {
    // One inline line on top of the sm step: no description, no drawing.
    --title-font-size: theme("fontSize.sm");
    --title-line-height: theme("fontSize.sm[1].lineHeight");
    --py: 0.75rem;
    --px: 1rem;
    --gap: 0.5rem;
    --text-max-width: none;
    --media-size: 1rem;
    --glyph-size: 1rem;
  } @else if $step == sm {
    --title-font-size: 1rem;
    --title-line-height: 1.25rem;
    --description-font-size: 0.875rem;
    --description-line-height: 1.25rem;
    --py: 2rem;
    --px: 1.5rem;
    --gap: 0.75rem;
    --text-gap: 0.25rem;
    --text-max-width: 22.5rem;
    --media-size: 3rem;
    --glyph-size: 1.5rem;
    --medallion-display: flex;
    --drawn-display: none;
  } @else if $step == md {
    --title-font-size: 1.25rem;
    --title-line-height: 1.5rem;
    --description-font-size: 1rem;
    --description-line-height: 1.5rem;
    --py: 3rem;
    --px: 2rem;
    --gap: 1rem;
    --text-gap: 0.5rem;
    --text-max-width: 27.5rem;
    --media-size: 4rem;
    --glyph-size: 2rem;
    --medallion-display: flex;
    --drawn-display: none;
  } @else if $step == lg {
    --title-font-size: 1.25rem;
    --title-line-height: 1.625rem;
    --description-font-size: 1rem;
    --description-line-height: 1.5rem;
    --py: 3rem;
    --px: 1.5rem;
    --gap: 1.25rem;
    --text-gap: 0.5rem;
    --text-max-width: 32.5rem;
    --media-size: 7.5rem;
    --medallion-display: none;
    --drawn-display: flex;
  } @else if $step == xl {
    --title-font-size: 1.5rem;
    --title-line-height: 1.875rem;
    --description-font-size: 1rem;
    --description-line-height: 1.5rem;
    --py: 3rem;
    --px: 1.5rem;
    --gap: 1.5rem;
    --text-gap: 0.5rem;
    --text-max-width: 35rem;
    --media-size: 10rem;
    --medallion-display: none;
    --drawn-display: flex;
  }
}

.vc-empty-view {
  $auto: "";
  $xs: "";
  $md: "";
  $lg: "";
  $xl: "";
  $danger: "";
  $xsMuted: "";

  container: vc-empty-view / inline-size;

  @apply flex grow flex-col w-full min-w-0 text-center;

  &--size--auto {
    $auto: &;
  }

  &--size--xs {
    $xs: &;
  }

  &--size--md {
    $md: &;
  }

  &--size--lg {
    $lg: &;
  }

  &--size--xl {
    $xl: &;
  }

  @each $tone, $glyph-step in (primary: 600, secondary: 600, danger: 500) {
    &--tone--#{$tone} {
      --medallion-bg-color: var(--vc-empty-view-#{$tone}-bg-color, var(--color-#{$tone}-100));
      --medallion-color: var(--vc-empty-view-#{$tone}-icon-color, var(--color-#{$tone}-#{$glyph-step}));
    }
  }

  &--tone--danger {
    $danger: &;
  }

  // xs paints the glyph grey; danger keeps its tone.
  &--size--xs:not(#{$danger}) {
    $xsMuted: &;
  }

  &__inner {
    @include vc-empty-view-step(sm);

    @apply flex flex-col items-center w-full gap-[--gap] py-[--py] px-[--px];

    #{$auto} & {
      @container vc-empty-view (width >= theme("containers.xl")) {
        @include vc-empty-view-step(md);
      }

      @container vc-empty-view (width >= 60rem) {
        @include vc-empty-view-step(lg);
      }
    }

    #{$md} & {
      @media (width >= theme("screens.md")) {
        @include vc-empty-view-step(md);
      }
    }

    #{$lg} & {
      @include vc-empty-view-step(md);

      @media (width >= theme("screens.md")) {
        @include vc-empty-view-step(lg);
      }
    }

    #{$xl} & {
      @include vc-empty-view-step(lg);

      --py: 2rem;

      @media (width >= theme("screens.md")) {
        @include vc-empty-view-step(xl);
      }
    }

    #{$xs} & {
      @include vc-empty-view-step(xs);

      @apply flex-row text-start;
    }
  }

  &__media {
    --vc-empty-icon-size: var(--media-size);

    @apply flex justify-center;
  }

  &__medallion {
    @apply items-center justify-center flex-none size-[--media-size] rounded-full bg-[--medallion-bg-color];

    display: var(--medallion-display);

    #{$xs} & {
      --medallion-bg-color: transparent;
    }
  }

  &__glyph {
    --vc-icon-size: var(--glyph-size);
    --vc-icon-color: var(--medallion-color);

    #{$xsMuted} & {
      --vc-icon-color: var(--color-secondary-500);
    }
  }

  &__drawn-icon {
    display: var(--drawn-display);
  }

  &__content {
    @apply flex flex-col items-center w-full max-w-[--text-max-width] gap-[--text-gap];

    #{$xs} & {
      @apply flex-1 items-start;
    }
  }

  &__text {
    @apply text-[length:--title-font-size] leading-[--title-line-height] font-bold text-neutral-950 text-balance;

    #{$xs} & {
      @apply font-normal text-neutral-600;
    }
  }

  &__description {
    @apply text-[length:--description-font-size] leading-[--description-line-height] text-neutral-600 text-pretty;

    #{$xs} & {
      @apply hidden;
    }
  }

  &__buttons {
    @apply flex flex-wrap items-center justify-center gap-3 pt-1;

    #{$xs} & {
      @apply pt-0;
    }
  }

  &__hint {
    @apply text-sm text-neutral-600;
  }
}
</style>
