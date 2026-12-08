<template>
  <div
    :class="[
      'vc-switch',
      `vc-switch--color--${color}`,
      `vc-switch--size--${size}`,
      `vc-switch--label--${labelPosition}`,
    ]"
  >
    <!-- Workarounds to fix Firefox label click bug -->
    <button
      v-if="hasLabel()"
      :id="labelId"
      aria-hidden="true"
      tabindex="-1"
      type="button"
      class="vc-switch__label"
      :disabled="disabled"
      @click="onLabelClick"
    >
      <slot>{{ label }}</slot>
    </button>

    <!-- The input is display:none, so the track is the one control assistive technology sees.
         Unless ariaLabel is set, a label or default slot names it via aria-labelledby, even though
         the label button is aria-hidden. -->
    <button
      ref="switchElement"
      role="switch"
      :aria-checked="modelValue ? 'true' : 'false'"
      :aria-label="ariaLabel || (hasLabel() ? undefined : name)"
      :aria-labelledby="!ariaLabel && hasLabel() ? labelId : undefined"
      :disabled="disabled"
      type="button"
      class="vc-switch__bg"
      @click="change"
    >
      <span class="vc-switch__circle" />
    </button>

    <input
      :id="componentId"
      :aria-label="ariaLabel || name"
      :value="value"
      :checked="modelValue"
      :aria-checked="modelValue"
      :disabled="disabled"
      type="checkbox"
      :data-test-id="testId"
      @change="change"
    />
  </div>
</template>

<script setup lang="ts">
import { useSlots, useTemplateRef } from "vue";
import { useComponentId } from "@/ui-kit/composables";

export interface IEmits {
  (event: "update:modelValue", value?: boolean): void;
  (event: "change", value: boolean): void;
}

interface IProps {
  modelValue?: boolean;
  disabled?: boolean;
  /** Accessible name of last resort: used only when there is neither `ariaLabel` nor a visible label. */
  name?: string;
  value?: boolean;
  color?: VcSwitchColorType;
  size?: "xs" | "sm" | "md" | "lg";
  labelPosition?: "left" | "right";
  /** Visible label; the default slot replaces it. Names the switch unless `ariaLabel` is set. */
  label?: string;
  /** Accessible name; overrides the visible label and `name`. Keep the visible label's words in it (WCAG 2.5.3). */
  ariaLabel?: string;
  testId?: string;
}

const emit = defineEmits<IEmits>();
const props = withDefaults(defineProps<IProps>(), {
  size: "md",
  color: "primary",
  labelPosition: "left",
});

const switchElement = useTemplateRef("switchElement");
const componentId = useComponentId("input");
const labelId = useComponentId("switch-label");
const slots = useSlots();

// Not a computed: slots are not reactive, so a slot added or removed later would leave it stale.
function hasLabel(): boolean {
  return !!props.label || !!slots.default;
}

// Dev warning for accessibility
if (import.meta.env.DEV) {
  if (!props.ariaLabel && !props.name && !hasLabel()) {
    // eslint-disable-next-line no-console
    console.warn("VcSwitch: Switch should have ariaLabel, name, label, or slot content for accessibility");
  }
}

function onLabelClick() {
  if (switchElement.value) {
    switchElement.value.focus();
    change();
  }
}

function change() {
  if (props.disabled) {
    return;
  }

  const newValue = !props.modelValue;
  emit("update:modelValue", newValue);
  emit("change", newValue);
}
</script>

<style lang="scss">
.vc-switch {
  $colors: primary, secondary, success, info, neutral, warning, danger, accent;

  $checked: "";
  $disabled: "";
  $bg: "";
  $left: "";
  $right: "";

  // The light unchecked fill is under 3:1 against the page and the knob (WCAG 1.4.11), so the unchecked
  // track takes a border and its knob a ring; the dark kit file retunes the ring for the dark scales.
  --color: var(--color-neutral-300);
  --border-color: var(--color-neutral-500);
  --knob-ring-color: var(--unchecked-knob-ring-color, var(--color-neutral-500));

  @apply relative inline-flex items-center;

  &--size {
    &--xs {
      --w: 1.25rem;
      --circle-size: 0.625rem;

      @apply text-xxs;
    }

    &--sm {
      --w: 1.5rem;
      --circle-size: 0.75rem;

      @apply text-xs;
    }

    &--md {
      --w: 1.875rem;
      --circle-size: 1rem;

      @apply text-xs;
    }

    &--lg {
      --w: 2.375rem;
      --circle-size: 1.25rem;

      @apply text-sm;
    }
  }

  &:has(input:disabled) {
    $disabled: &;

    --color: var(--color-neutral-200);
    --border-color: var(--color-neutral-300);
    --knob-ring-color: var(--color-neutral-300);

    @apply cursor-not-allowed;
  }

  &:has(input:checked) {
    $checked: &;

    --border-color: var(--color);
    --knob-ring-color: transparent;
  }

  @each $color in $colors {
    &--color {
      &--#{$color}#{$checked} {
        --color: var(--color-#{$color}-500);

        &#{$disabled} {
          --color: var(--color-#{$color}-200);
        }
      }
    }
  }

  &--label {
    &--left {
      $left: &;
    }

    &--right {
      $right: &;
    }
  }

  &__label {
    @apply text-neutral-950 font-normal cursor-pointer;

    #{$disabled} & {
      @apply cursor-not-allowed;
    }

    &:focus {
      @apply outline-none;
    }

    #{$left} & {
      @apply order-first me-2;
    }

    #{$right} & {
      @apply order-last ms-2;
    }
  }

  input {
    @apply hidden;
  }

  &__bg {
    $bg: &;

    @apply order-1 relative block h-[--circle-size] w-[--w] box-content rounded-full bg-current border border-[--border-color] text-[--color] p-0.5 cursor-pointer;

    #{$disabled} & {
      @apply cursor-not-allowed;
    }
  }

  &__circle {
    @apply relative block left-0 size-[--circle-size] bg-additional-50 rounded-full ring-1 ring-[color:--knob-ring-color] transition-[left];

    #{$checked} & {
      @apply left-[calc(100%-var(--circle-size))];
    }
  }
}
</style>
