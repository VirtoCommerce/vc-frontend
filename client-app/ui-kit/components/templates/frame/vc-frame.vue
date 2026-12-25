<template>
  <div class="vc-frame">
    <slot name="header" />

    <main id="main-content" class="vc-frame__main">
      <slot />
    </main>

    <div v-if="hasSlotContent($slots.footer?.())" class="vc-frame__footer">
      <slot name="footer" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { inject, provide } from "vue";
import { hasSlotContent } from "@/ui-kit/utilities";
import { vcFrameKey } from "./vc-frame-context";
import type { VNode } from "vue";

defineSlots<{
  /**
   * The page header. Rendered with no wrapper: each root element of this slot is a direct child of the frame, so a
   * `position: sticky` piece sticks for the whole page. Wrapping the pieces in one block element kills sticky. A
   * piece takes the frame's header width, `inline-size: var(--vc-frame-header-width, 100%)`, centred with auto
   * margins; the frame sizes the footer the same way, with `--vc-frame-footer-offset-x`.
   */
  header?: () => VNode[];
  /** The page content, inside the frame's `<main id="main-content">`, the skip-to-content target. */
  default?: () => VNode[];
  /**
   * The page footer, inside the frame's `vc-frame__footer` div; no div when the slot renders only comments or blank
   * text.
   */
  footer?: () => VNode[];
}>();

if (import.meta.env.DEV && inject(vcFrameKey, false)) {
  // eslint-disable-next-line no-console
  console.warn(
    'VcFrame: rendered inside another VcFrame. A page has one frame: one <main id="main-content">, one header and footer.',
  );
}

provide(vcFrameKey, true);
</script>

<style lang="scss" src="./vc-frame.scss"></style>
