<template>
  <component
    :is="tag"
    ref="el"
    :data-test-id="testId"
    :tabindex="tabindex"
    :class="[
      'vc-scrollbar',
      {
        'vc-scrollbar--vertical': vertical,
        'vc-scrollbar--horizontal': horizontal,
        'vc-scrollbar--disabled': disabled,
        'vc-scrollbar--no-bar': noBar,
        'vc-scrollbar--stable-gutter': stableGutter,
      },
    ]"
    @scroll="onScroll"
    @mousedown="onMousedown"
  >
    <slot />
  </component>
</template>

<script setup lang="ts">
import { useDebounceFn, useEventListener, useMutationObserver, useResizeObserver, useThrottleFn } from "@vueuse/core";
import { computed, nextTick, onMounted, provide, ref, useTemplateRef, watch } from "vue";
import { FOCUSABLE_CONTENT_SELECTOR, getColorValue, hasNegativeTabindex } from "@/ui-kit/utilities";
import { isCollapsedBox, vcScrollbarKey } from "./vc-scrollbar-context";

interface IEmits {
  /** An arrival at the edge: after a scroll, resize, content change, or an axis turned back on after it left this edge; enabled axes only. Not on mount or an axis's first enabling: the region opens at this edge. */
  (event: "reachTop"): void;
  /** An arrival at the edge: after a scroll, mount, resize, content change or an axis being enabled; enabled axes only. */
  (event: "reachBottom"): void;
  /** An arrival at the edge: after a scroll, resize, content change, or an axis turned back on after it left this edge; enabled axes only. Not on mount or an axis's first enabling: the region opens at this edge. */
  (event: "reachLeft"): void;
  /** An arrival at the edge: after a scroll, mount, resize, content change or an axis being enabled; enabled axes only. */
  (event: "reachRight"): void;
  (event: "scroll", payload: VcScrollbarPayloadType): void;
}

interface IProps {
  disabled?: boolean;
  vertical?: boolean;
  horizontal?: boolean;
  noBar?: boolean;
  /**
   * Keeps the vertical bar's space while the content fits, so the content does not move when the bar comes or goes,
   * or when `disabled` stops the scroll. No effect on a horizontal bar, with `noBar`, or with overlay scrollbars
   * (they never move the content). Off: Chrome and Safari reserve nothing; in Firefox VcScrollbar keeps the space
   * anyway.
   */
  stableGutter?: boolean;
  /**
   * Always a tab stop. Without it an overflowing region with nothing focusable inside becomes one,
   * unless it holds an interactive role (a listbox, a menu…) and nothing tabbable: that region gets
   * `tabindex="-1"`, and a press on its own area does not focus it. axe reports that region
   * (`scrollable-region-focusable`) unless it is the popup itself, as a listbox a combobox controls.
   */
  focusable?: boolean;
  tag?: string;
  trackColor?: string;
  thumbColor?: string;
  /** Pixels from an edge that already count as reaching it; with 0 or more, a gap of up to a pixel always does. */
  edgeThreshold?: number;
  testId?: string;
}

const emit = defineEmits<IEmits>();

const props = withDefaults(defineProps<IProps>(), {
  vertical: false,
  horizontal: false,
  disabled: false,
  noBar: false,
  stableGutter: false,
  focusable: false,
  tag: "div",
  edgeThreshold: 0,
});

if (import.meta.env.DEV && props.stableGutter && props.horizontal && !props.vertical) {
  // eslint-disable-next-line no-console
  console.warn(
    "VcScrollbar: `stable-gutter` keeps the vertical bar's space only; CSS cannot reserve a horizontal bar's. " +
      "Drop `stable-gutter`, or add `vertical` if the region also scrolls vertically.",
  );
}

const el = useTemplateRef<HTMLElement>("el");

// Published so a descendant (VcLoadMore) reads the same edges the reach-* events come from.
const isAtTop = ref(true);
const isAtBottom = ref(false);
const isAtLeft = ref(true);
const isAtRight = ref(false);

// Bumped on every real measurement: the edges are debounced, so a reader needs to know they are fresh.
const measuredAt = ref(0);

provide(vcScrollbarKey, { el, isAtTop, isAtBottom, isAtLeft, isAtRight, measuredAt, remeasure });

// A scrollable region must be keyboard-reachable (axe: scrollable-region-focusable), but a tab stop
// on an `aria-activedescendant` listbox would break the combobox pattern, so it yields to an
// interactive container role on the region or its direct child (a list holding only options).
const INTERACTIVE_CONTAINER_ROLES = [
  "listbox",
  "menu",
  "menubar",
  "tree",
  "treegrid",
  "grid",
  "tablist",
  "combobox",
  "radiogroup",
];

const INTERACTIVE_CONTAINER_SELECTOR = INTERACTIVE_CONTAINER_ROLES.map((role) => `[role="${role}"]`).join(", ");

const INTERACTIVE_CHILD_SELECTOR = INTERACTIVE_CONTAINER_ROLES.map((role) => `:scope > [role="${role}"]`).join(", ");

const autoTabStop = ref<0 | -1 | undefined>();

const tabindex = computed(() => (props.focusable ? 0 : autoTabStop.value));

function updateAutoTabStop(): void {
  const target = el.value;

  if (!target || props.disabled || (!props.vertical && !props.horizontal)) {
    autoTabStop.value = undefined;
    return;
  }

  // Chromium makes an overflowing region with nothing tabbable in it a tab stop on its own, so
  // keeping it out takes an explicit -1. Set whether or not it overflows yet: a popup's list is
  // measured a debounce after it opens, and a Tab pressed before that would land on it.
  if (target.matches(INTERACTIVE_CONTAINER_SELECTOR) || target.querySelector(INTERACTIVE_CHILD_SELECTOR)) {
    const hasTabStop = [...target.querySelectorAll(FOCUSABLE_CONTENT_SELECTOR)].some(
      (element) => !hasNegativeTabindex(element),
    );

    autoTabStop.value = hasTabStop ? undefined : -1;
    return;
  }

  const overflows =
    (props.vertical && target.scrollHeight > target.clientHeight) ||
    (props.horizontal && target.scrollWidth > target.clientWidth);

  if (!overflows) {
    autoTabStop.value = undefined;
    return;
  }

  autoTabStop.value = target.querySelector(FOCUSABLE_CONTENT_SELECTOR) ? undefined : 0;
}

// The -1 only keeps the region out of the Tab order; a press on its own area (padding, the bar)
// must not focus it and pull focus off the control that drives the list. The middle button is
// left to the browser for autoscroll, at the cost of that press focusing the region.
function onMousedown(event: MouseEvent): void {
  const region = el.value;
  const { target } = event;

  if (
    event.button === 1 ||
    autoTabStop.value !== -1 ||
    region?.getAttribute("tabindex") !== "-1" ||
    !(target instanceof Element)
  ) {
    return;
  }

  // Only the region's own area and the interactive container: text beside it stays selectable.
  const container = target.closest(INTERACTIVE_CONTAINER_SELECTOR);
  const isOwnArea = target === region || (!!container && region.contains(container));

  if (isOwnArea && target.closest(`${FOCUSABLE_CONTENT_SELECTOR}, [tabindex]`) === region) {
    event.preventDefault();
  }
}

function checkContent(): void {
  updateAutoTabStop();

  if (el.value) {
    updateEdges(el.value);
  }
}

// maxWait: content that keeps changing (a spinner) would otherwise postpone the check forever.
const scheduleContentUpdate = useDebounceFn(checkContent, 100, { maxWait: 300 });

function remeasure(): void {
  void scheduleContentUpdate();
}

onMounted(() => {
  void nextTick(checkContent);
});

// flush: "post": a pre-flush watcher would run before these props' overflow classes (below)
// reach the DOM, reading scrollHeight/clientHeight off the still-stale layout.
// These props also decide which axes may announce, so they re-measure.
watch([() => props.vertical, () => props.horizontal, () => props.disabled], checkContent, {
  flush: "post",
});

// The element's own box (ResizeObserver) stays fixed while slot content rendered by OTHER
// components grows: structural and text changes are seen by the MutationObserver, image loads
// only by the capture-phase load listener (load doesn't bubble and isn't a mutation). Attributes
// are watched too, since FOCUSABLE_CONTENT_SELECTOR and the role guard both read them.
useResizeObserver(el, scheduleContentUpdate);
useMutationObserver(el, scheduleContentUpdate, {
  childList: true,
  subtree: true,
  characterData: true,
  attributes: true,
  attributeFilter: ["disabled", "tabindex", "href", "contenteditable", "role"],
});
useEventListener(el, "load", scheduleContentUpdate, { capture: true });

const SUBPIXEL_TOLERANCE = 1;

// Measured on content changes as well as on scroll: content that fits never scrolls. Emits
// arrivals only; whether to ask for more is the caller's decision.
function updateEdges(target: HTMLElement): Omit<VcScrollbarPayloadType, "scrollTop" | "scrollLeft"> {
  const { scrollTop, scrollLeft, scrollHeight, scrollWidth, clientHeight, clientWidth } = target;
  // At a zoom or device pixel ratio other than 1, scrollTop is fractional against whole-pixel sizes
  // and the end of a scroll may stop short of them by a fraction of a pixel.
  const threshold = props.edgeThreshold + SUBPIXEL_TOLERANCE;

  const measured = {
    isAtTop: scrollTop <= threshold,
    isAtBottom: scrollTop + clientHeight >= scrollHeight - threshold,
    isAtLeft: scrollLeft <= threshold,
    isAtRight: scrollLeft + clientWidth >= scrollWidth - threshold,
  };

  if (isCollapsedBox(target)) {
    return measured;
  }

  measuredAt.value++;

  // An axis that cannot scroll sits at both edges by definition, so it announces nothing.
  const isVerticalScrollable = props.vertical && !props.disabled;
  const isHorizontalScrollable = props.horizontal && !props.disabled;

  // The refs still hold the previous measurement, which makes these arrivals rather than states.
  if (isVerticalScrollable && measured.isAtTop && !isAtTop.value) {
    emit("reachTop");
  }
  if (isVerticalScrollable && measured.isAtBottom && !isAtBottom.value) {
    emit("reachBottom");
  }
  if (isHorizontalScrollable && measured.isAtLeft && !isAtLeft.value) {
    emit("reachLeft");
  }
  if (isHorizontalScrollable && measured.isAtRight && !isAtRight.value) {
    emit("reachRight");
  }

  // Written only for axes that can emit, or enabling one later would find it already "arrived".
  if (isVerticalScrollable) {
    isAtTop.value = measured.isAtTop;
    isAtBottom.value = measured.isAtBottom;
  }

  if (isHorizontalScrollable) {
    isAtLeft.value = measured.isAtLeft;
    isAtRight.value = measured.isAtRight;
  }

  return measured;
}

const onScroll = useThrottleFn(
  (event: Event) => {
    const target = event.target as HTMLElement;
    if (!target) {
      return;
    }

    void scheduleContentUpdate();

    // Read before updateEdges runs the reach-* handlers, which may scroll.
    const { scrollTop, scrollLeft } = target;

    const edges = updateEdges(target);

    emit("scroll", { scrollTop, scrollLeft, ...edges });
  },
  100,
  true,
);

defineExpose({ el });

const _trackColor = computed(() => getColorValue(props.trackColor));
const _thumbColor = computed(() => getColorValue(props.thumbColor));
</script>

<style lang="scss">
@use "@/ui-kit/styles/focus-ring" as *;

.vc-scrollbar {
  $vertical: "";
  $horizontal: "";
  $disabled: "";
  $no-bar: "";
  $stable-gutter: "";

  --props-track-color: v-bind(_trackColor);
  --track-color: var(--vc-scrollbar-track-color, var(--props-track-color, theme("colors.neutral.100")));

  --props-thumb-color: v-bind(_thumbColor);
  --thumb-color: var(--vc-scrollbar-thumb-color, var(--props-thumb-color, theme("colors.neutral.400")));

  overflow: unset;

  // A scroll region is size-constrained by construction, so an outset ring clips
  // against its container: invert the shared offset.
  &:focus-visible {
    @include focus-ring($inset: true);
  }

  &--vertical {
    $vertical: &;

    @apply overflow-y-auto;
  }

  &--horizontal {
    $horizontal: &;

    @apply overflow-x-auto;
  }

  &--disabled {
    $disabled: &;

    @apply overflow-hidden;
  }

  &--no-bar {
    $no-bar: &;

    /* Firefox */
    scrollbar-width: none;

    /* IE and Edge */
    -ms-overflow-style: none;

    /* WebKit browsers (Chrome, Safari) */
    &::-webkit-scrollbar {
      @apply hidden;
    }
  }

  &--stable-gutter {
    $stable-gutter: &;
  }

  &#{$vertical}:not(#{$horizontal}) {
    @apply overflow-x-hidden;
  }

  &#{$horizontal}:not(#{$vertical}) {
    @apply overflow-y-hidden;
  }

  &#{$vertical}#{$stable-gutter} {
    scrollbar-gutter: stable;
  }

  &#{$horizontal}:not(#{$no-bar}),
  &#{$vertical}:not(#{$no-bar}) {
    scroll-behavior: smooth;

    /* Firefox */
    @supports not selector(::-webkit-scrollbar) {
      scrollbar-gutter: stable;
      scrollbar-width: thin;
      scrollbar-color: var(--thumb-color) var(--track-color);
    }

    /* webkit */
    &:hover {
      &::-webkit-scrollbar-track {
        @apply opacity-100;
      }

      &::-webkit-scrollbar-thumb {
        @apply opacity-100;
      }
    }

    &::-webkit-scrollbar {
      @apply size-[--vc-scrollbar-size];
    }

    &::-webkit-scrollbar-track {
      @apply bg-[--track-color] opacity-70 rounded;
    }

    &::-webkit-scrollbar-thumb {
      @apply bg-[--thumb-color] opacity-70 rounded;
    }
  }
}
</style>
