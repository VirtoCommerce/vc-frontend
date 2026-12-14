<template>
  <div
    ref="rootEl"
    class="vc-empty-view"
    :class="[`vc-empty-view--color--${media.color}`, { [`vc-empty-view--size--${size}`]: size !== 'sm' }]"
  >
    <div class="vc-empty-view__inner">
      <div v-if="$slots.icon || media.glyph" class="vc-empty-view__media">
        <slot name="icon">
          <!-- eslint-disable-next-line vue/no-v-html -- a bundled drawing, sanitized by loadEmptyViewDrawing -->
          <span v-if="shouldShowPicture" class="vc-empty-view__picture" aria-hidden="true" v-html="drawingSvg" />

          <span class="vc-empty-view__plate" aria-hidden="true">
            <VcIcon class="vc-empty-view__icon" :name="media.glyph" :variant="media.drawing ? 'outline' : undefined" />
          </span>
        </slot>
      </div>

      <div v-if="hasContent()" class="vc-empty-view__content">
        <slot>
          <div v-if="text || $slots.text" class="vc-empty-view__text">
            <slot name="text">{{ text }}</slot>
          </div>

          <div v-if="description || $slots.description" class="vc-empty-view__description">
            <slot name="description">{{ description }}</slot>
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
import { computed, onMounted, ref, useAttrs, useSlots, useTemplateRef, watch } from "vue";
import {
  isEmptyViewVariant,
  loadEmptyViewDrawing,
  resolveEmptyViewMedia,
  warnEmptyViewOnce,
} from "./vc-empty-view-media";

interface IProps {
  /** The title. The `#text` slot replaces its content, e.g. with the page's `<h1>`. */
  text?: string;
  /** The line under the title. The `#description` slot replaces its content. */
  description?: string;
  /** The small line under the actions, e.g. "Error code: 404". */
  hint?: string;
  /**
   * `auto` takes sm below 36rem of the parent's width, md below 64rem, lg above; it needs a parent that gives it a
   * width. Below the md breakpoint an explicit lg shows as md, and xl as lg with a 2rem vertical padding; sm and md
   * stay as they are.
   */
  size?: VcEmptyViewSizeType;
  /**
   * The artwork of the `empty` variant. A drawing name shows the drawing at lg and xl and its own glyph in a medallion
   * at sm and md; any other name is a VcIcon glyph in the medallion at every size.
   */
  icon?: VcEmptyViewDrawingType | (string & {});
  /** `empty` shows `icon`; `search` and `error` show their own artwork and ignore `icon`. */
  variant?: VcEmptyViewVariantType;
  /**
   * The medallion's colour; the default is the variant's: for `empty` the drawing's own, or primary for a glyph.
   * Drawings keep theirs.
   */
  color?: VcEmptyViewColorType;
}

const props = withDefaults(defineProps<IProps>(), {
  size: "auto",
  variant: "empty",
});

const slots = useSlots();

const rootEl = useTemplateRef<HTMLElement>("rootEl");

const SIZES_WITH_DRAWING = new Set<VcEmptyViewSizeType>(["auto", "lg", "xl"]);

const media = computed(() => resolveEmptyViewMedia({ variant: props.variant, icon: props.icon, color: props.color }));

function hasContent(): boolean {
  return !!(props.text || props.description || slots.text || slots.description || slots.default);
}

const drawingName = computed(() => (SIZES_WITH_DRAWING.has(props.size) ? media.value.drawing : undefined));

const drawingSvg = ref("");

const hasDrawingFailed = ref(false);

// The frame stands while the drawing loads, so the medallion never shows first; a failed load removes it.
const shouldShowPicture = computed(() => !!drawingName.value && !hasDrawingFailed.value);

let latestLoadToken = 0;

watch(
  drawingName,
  async (name) => {
    const token = ++latestLoadToken;

    drawingSvg.value = "";
    hasDrawingFailed.value = false;

    const svg = name ? await loadEmptyViewDrawing(name) : "";

    if (token === latestLoadToken) {
      drawingSvg.value = svg;
      hasDrawingFailed.value = !svg;
    }
  },
  { immediate: true },
);

if (import.meta.env.DEV) {
  const attrs = useAttrs();

  if (attrs.title !== undefined) {
    warnEmptyViewOnce("`title` is not the title: pass it as `text`. `title` becomes a tooltip on the whole view.");
  }

  watch(
    () => props.variant,
    (variant) => {
      if (!isEmptyViewVariant(variant)) {
        warnEmptyViewOnce(`Unknown variant "${variant}": use "empty", "search" or "error".`);
      }
    },
    { immediate: true },
  );

  onMounted(() => {
    const el = rootEl.value;

    if (props.size === "auto" && el?.offsetParent && el.getBoundingClientRect().width === 0) {
      warnEmptyViewOnce(
        'size="auto" measured 0 width: its parent gives it no width (a shrink-to-fit parent). Pass an explicit size.',
      );
    }
  });
}
</script>

<style lang="scss">
// Size steps. `auto` reads the width it is given through a container query on the root, so the step variables live
// on `__inner` (a container cannot query itself); below the md breakpoint an explicit lg / xl steps down one size.
@mixin vc-empty-view-step($step) {
  @if $step == sm {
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
    --plate-display: flex;
    --picture-display: none;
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
    --plate-display: flex;
    --picture-display: none;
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
    --glyph-size: 3.75rem;
    --plate-display: none;
    --picture-display: block;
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
    --glyph-size: 5rem;
    --plate-display: none;
    --picture-display: block;
  }
}

.vc-empty-view {
  $colors: primary, secondary, accent, neutral, info, success, warning, danger;

  $auto: "";
  $md: "";
  $lg: "";
  $xl: "";
  $picture: "";

  // Primary is the base, so an unknown colour still paints the medallion.
  --plate-bg: var(--vc-empty-view-primary-plate-bg);
  --icon-color: var(--vc-empty-view-primary-icon);

  @apply flex grow flex-col w-full min-w-0 text-center;

  &--size--auto {
    $auto: &;

    // Only `auto` is a container: in a shrink-to-fit parent an explicit size keeps its content's width.
    container: vc-empty-view / inline-size;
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

  @each $color in $colors {
    &--color--#{$color} {
      --plate-bg: var(--vc-empty-view-#{$color}-plate-bg);
      --icon-color: var(--vc-empty-view-#{$color}-icon);
    }
  }

  &__inner {
    @include vc-empty-view-step(sm);

    @apply flex flex-col items-center w-full gap-[--gap] py-[--py] px-[--px];

    #{$auto} & {
      @container vc-empty-view (width >= theme("containers.xl")) {
        @include vc-empty-view-step(md);
      }

      @container vc-empty-view (width >= theme("containers.5xl")) {
        @include vc-empty-view-step(lg);
      }
    }

    #{$md} & {
      @include vc-empty-view-step(md);
    }

    #{$lg} & {
      @include vc-empty-view-step(md);

      @media (width >= theme("screens.md")) {
        @include vc-empty-view-step(lg);
      }
    }

    #{$xl} & {
      @include vc-empty-view-step(lg);

      // The design's xl on a phone: lg with a 2rem vertical padding, not lg's 3rem.
      --py: 2rem;

      @media (width >= theme("screens.md")) {
        @include vc-empty-view-step(xl);
      }
    }
  }

  &__media {
    @apply flex justify-center;
  }

  // The drawing paints from the palette and the `--vc-drawing-*` tokens; the medallion reads `--vc-empty-view-*`.
  // Both families: client-app/assets/styles/README.md, "VcEmptyView colour tokens" and "Drawing colour tokens".
  &__picture {
    $picture: &;

    @apply flex-none size-[--media-size] [display:var(--picture-display)];

    svg {
      @apply block size-full;
    }
  }

  // The medallion. Next to a drawing it gives way to it at lg and xl; a glyph alone keeps it at every size.
  &__plate {
    @apply flex items-center justify-center flex-none size-[--media-size] rounded-full bg-[--plate-bg];

    #{$picture} + & {
      @apply [display:var(--plate-display)];
    }
  }

  &__icon {
    --vc-icon-size: var(--glyph-size);
    --vc-icon-color: var(--icon-color);
  }

  &__content {
    @apply flex flex-col items-center w-full max-w-[--text-max-width] gap-[--text-gap];
  }

  &__text {
    @apply text-[length:--title-font-size] leading-[--title-line-height] font-bold text-neutral-950 text-balance;
  }

  &__description {
    @apply text-[length:--description-font-size] leading-[--description-line-height] text-neutral-600 text-pretty;
  }

  &__buttons {
    @apply flex flex-wrap items-center justify-center gap-3 pt-1;
  }

  &__hint {
    @apply text-sm text-neutral-600;
  }
}
</style>
