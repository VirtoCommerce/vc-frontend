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

<style lang="scss" src="./vc-empty-view.scss"></style>
