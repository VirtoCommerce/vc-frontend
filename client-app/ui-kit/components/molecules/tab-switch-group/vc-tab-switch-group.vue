<template>
  <div
    ref="root"
    class="vc-tab-switch-group"
    :class="`vc-tab-switch-group--direction--${orientation}`"
    role="radiogroup"
    :aria-orientation="isVertical ? 'vertical' : undefined"
    tabindex="-1"
    @keydown="onKeydown"
  >
    <span
      v-if="pillRect"
      ref="pill"
      class="vc-tab-switch-group__pill"
      :style="pillStyle"
      aria-hidden="true"
      data-test-id="vc-tab-switch-group-pill"
    />

    <slot />
  </div>
</template>

<script setup lang="ts">
import { usePreferredReducedMotion, useResizeObserver } from "@vueuse/core";
import { computed, onMounted, provide, ref, shallowReactive, useTemplateRef, watch } from "vue";
import { useComponentId } from "@/ui-kit/composables";
import { getRovingFocusTarget } from "@/ui-kit/utilities";
import { vcTabSwitchGroupKey } from "./vc-tab-switch-group-context";

interface IEmits {
  (event: "change", value: VcTabSwitchGroupValueType): void;
}

interface IProps {
  /**
   * `vertical` stacks the items, for a group that does not fit in one row. A vertical group is block-level, with each
   * item as wide as the group: it fills its container in normal flow, a flex-row parent keeps it as
   * wide as its widest item, and `width: fit-content` (`@apply w-fit`) in your own element class keeps it so anywhere.
   */
  direction?: VcTabSwitchGroupDirectionType;
}

const emit = defineEmits<IEmits>();

const props = withDefaults(defineProps<IProps>(), {
  direction: "horizontal",
});

defineSlots<{
  /** `VcTabSwitch` items. Name the group with `aria-label` or `aria-labelledby`. */
  default?: () => unknown;
}>();

const model = defineModel<VcTabSwitchGroupValueType>();

const PILL_DURATION_MS = 520;
const PILL_EASING = "cubic-bezier(0.34, 0.86, 0.22, 1)";
// The share of the move at which the pill spans both items before it settles on the new one.
const PILL_STRETCH_OFFSET = 0.42;
const PILL_AXES = {
  horizontal: { start: "left", size: "width", offsetStart: "offsetLeft", offsetSize: "offsetWidth" },
  vertical: { start: "top", size: "height", offsetStart: "offsetTop", offsetSize: "offsetHeight" },
} as const;

const reducedMotion = usePreferredReducedMotion();

const root = useTemplateRef<HTMLElement>("root");
const pill = useTemplateRef<HTMLElement>("pill");
const pillRect = ref<{ left: number; top: number; width: number; height: number } | null>(null);
let pillAnimation: Animation | undefined;

const name = useComponentId("tab-switch-group");
const registeredItems = shallowReactive(new Set<VcTabSwitchGroupItemType>());

const isVertical = computed(() => props.direction === "vertical");
const orientation = computed<VcTabSwitchGroupDirectionType>(() => (isVertical.value ? "vertical" : "horizontal"));

function select(value: VcTabSwitchGroupValueType): void {
  model.value = value;
  emit("change", value);
}

function register(item: VcTabSwitchGroupItemType): () => void {
  registeredItems.add(item);

  return () => {
    registeredItems.delete(item);
  };
}

// A checked item that is disabled is no tab stop, so it does not count either.
const hasCheckedItem = computed(() =>
  Array.from(registeredItems).some((item) => !item.disabled() && item.value() === model.value),
);

const pillStyle = computed(() => {
  const rect = pillRect.value;

  return rect && { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` };
});

// The pill is hidden in classic; a design that shows it (soft) gets the checked look sliding between the items.
function placePill(animate: boolean): void {
  const checkedEl = root.value?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]');
  // A move during a running slide starts where the pill is drawn, not at the previous target.
  const drawnPill = pillAnimation?.playState === "running" ? pill.value : null;
  const { start, size, offsetStart, offsetSize } = PILL_AXES[orientation.value];
  const from =
    drawnPill && pillRect.value
      ? { ...pillRect.value, [start]: drawnPill[offsetStart], [size]: drawnPill[offsetSize] }
      : pillRect.value;
  const to = checkedEl
    ? {
        left: checkedEl.offsetLeft,
        top: checkedEl.offsetTop,
        width: checkedEl.offsetWidth,
        height: checkedEl.offsetHeight,
      }
    : null;

  pillRect.value = to;
  pillAnimation?.cancel();

  const isMoved = !!from && !!to && (from[start] !== to[start] || from[size] !== to[size]);

  if (!animate || !isMoved || reducedMotion.value === "reduce" || !pill.value) {
    return;
  }

  // Not a transform: scaling would squash the rounded ends and the shadow of the stretched pill.
  const stretchStart = Math.min(from[start], to[start]);
  const stretchEnd = Math.max(from[start] + from[size], to[start] + to[size]);

  pillAnimation = pill.value.animate(
    [
      { [start]: `${from[start]}px`, [size]: `${from[size]}px` },
      { [start]: `${stretchStart}px`, [size]: `${stretchEnd - stretchStart}px`, offset: PILL_STRETCH_OFFSET },
      { [start]: `${to[start]}px`, [size]: `${to[size]}px` },
    ],
    { duration: PILL_DURATION_MS, easing: PILL_EASING },
  );
}

// Radio group keys: arrows move and select (wrapping), Home and End go to the ends; disabled items are skipped.
function onKeydown(event: KeyboardEvent): void {
  const el = root.value;

  if (!el) {
    return;
  }

  const items = Array.from(el.querySelectorAll<HTMLElement>('[role="radio"]:not([aria-disabled="true"])'));
  const target = getRovingFocusTarget(event, items, el);

  if (!target) {
    return;
  }

  event.preventDefault();
  target.focus();
  target.click();
}

watch(model, () => placePill(true), { flush: "post" });
watch(isVertical, () => placePill(false), { flush: "post" });

useResizeObserver(root, () => placePill(false));

onMounted(() => placePill(false));

provide(vcTabSwitchGroupKey, {
  modelValue: model,
  hasCheckedItem,
  name,
  select,
  register,
});
</script>

<style lang="scss">
.vc-tab-switch-group {
  --gap: var(--vc-tab-switch-group-gap, theme("spacing.1"));
  --padding: var(--vc-tab-switch-group-padding, 0px);
  --radius: var(--vc-tab-switch-group-radius, var(--vc-radius, 0.5rem));
  --bg-color: var(--vc-tab-switch-group-bg-color, transparent);

  // isolate: the pill sits under the items but above the track.
  @apply relative isolate [display:var(--display)] max-w-full gap-[--gap] p-[--padding] rounded-[--radius] bg-[--bg-color];

  &--direction {
    &--horizontal {
      --display: inline-flex;
    }

    // Block-level: the stack fills its container in normal flow.
    &--vertical {
      --display: flex;

      @apply flex-col;
    }
  }

  &__pill {
    @apply absolute -z-10 hidden pointer-events-none;
  }
}
</style>
