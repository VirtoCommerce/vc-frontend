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

<style lang="scss" src="./vc-switch.scss"></style>
