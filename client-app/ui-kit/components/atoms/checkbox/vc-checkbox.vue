<template>
  <div
    :class="[
      'vc-checkbox',
      `vc-checkbox--size--${size}`,
      `vc-checkbox--label--${labelPosition}`,
      {
        'vc-checkbox--disabled': disabled,
        'vc-checkbox--checked': isChecked,
        'vc-checkbox--indeterminate': indeterminate,
      },
    ]"
  >
    <component :is="containerTag" class="vc-checkbox__container" @click="onContainerClick">
      <!-- Hidden real input for form/a11y — ONLY in standalone mode -->
      <input
        v-if="!isInsideInteractive"
        ref="inputRef"
        type="checkbox"
        class="vc-checkbox__input"
        :aria-label="ariaLabel || ($slots.default ? undefined : name)"
        :name="name"
        :value="value"
        :disabled="disabled"
        :checked="isChecked"
        :indeterminate="indeterminate"
        :aria-checked="ariaCheckedValue"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedById"
        :data-test-id="testId"
        :tabindex="tabindex"
        @change="handleChange"
        @click="onClick"
      />

      <!-- Visual indicator — ALWAYS rendered -->
      <span class="vc-checkbox__indicator" aria-hidden="true" />

      <VcTooltip v-if="$slots.default" v-bind="tooltipBindings">
        <template #trigger>
          <span class="vc-checkbox__label">
            <slot v-bind="{ checked: isChecked }" />
          </span>
        </template>

        <template #content>
          <slot name="tooltip" :checked="isChecked" />
        </template>
      </VcTooltip>
    </component>

    <VcInputDetails
      :id="detailsId"
      class="vc-checkbox__details"
      :show-empty="showEmptyDetails"
      :message="message"
      :error="error"
      :single-line="singleLineMessage"
    />
  </div>
</template>

<script setup lang="ts">
import { includes } from "lodash-es";
import { computed, inject, ref, useSlots } from "vue";
import { INTERACTIVE_PARENT_KEY } from "@/ui-kit/components/molecules/menu-item/vc-menu-item-context";
import { useComponentId } from "@/ui-kit/composables";

interface IEmits {
  (event: "update:modelValue", value: boolean): void;
  (event: "change", value: boolean): void;
}

interface IProps {
  modelValue?: boolean;
  /**
   * Form field name. Used as the accessible name only when there is neither `ariaLabel` nor a default slot.
   * Ignored inside a clickable or linked `VcMenuItem` or inside a `VcVariantPicker`, where no input renders.
   */
  name?: string;
  value?: string | number | object;
  disabled?: boolean;
  indeterminate?: boolean;
  size?: "xs" | "sm" | "md";
  labelPosition?: "left" | "right";
  showEmptyDetails?: boolean;
  message?: string;
  error?: boolean;
  singleLineMessage?: boolean;
  testId?: string;
  preventDefault?: boolean;
  tabindex?: string;
  /**
   * Accessible name; overrides the slot label. Ignored inside a clickable or linked `VcMenuItem` or inside a
   * `VcVariantPicker`, where no input renders.
   */
  ariaLabel?: string;
  tooltip?: {
    placement?: VcPopoverPlacementType;
    width?: string;
    disabled?: boolean;
  };
}

const emit = defineEmits<IEmits>();

const props = withDefaults(defineProps<IProps>(), {
  modelValue: false,
  size: "md",
  labelPosition: "right",
  tooltip: () => ({
    placement: "bottom",
    width: "12rem",
    disabled: false,
  }),
});

const detailsId = useComponentId("checkbox") + "-details";

const inputRef = ref<HTMLInputElement | null>(null);

defineExpose({
  /** The native input, for a parent that hands focus to it; null inside an interactive parent, which renders none. */
  inputElement: computed(() => inputRef.value),
});

let forwardExpected = false;

const groupContext = inject<VcCheckboxGroupContextType | null>("checkboxGroupContext", null);
const isInsideInteractive = inject(INTERACTIVE_PARENT_KEY, ref(false));
const slots = useSlots();

// Dev warning for accessibility
if (import.meta.env.DEV) {
  if (!props.ariaLabel && !props.name && !slots.default) {
    // eslint-disable-next-line no-console
    console.warn("VcCheckbox: Checkbox should have ariaLabel, name, or slot content for accessibility");
  }
}

const isChecked = computed(() => {
  if (groupContext && !props.modelValue) {
    return includes(groupContext.modelValue.value, props.value);
  } else {
    return props.modelValue;
  }
});

const ariaCheckedValue = computed(() => (props.indeterminate ? "mixed" : isChecked.value));

const describedById = computed(() => (props.message ? detailsId : undefined));

const containerTag = computed(() => (isInsideInteractive.value ? "span" : "label"));

const tooltipBindings = computed(() => ({
  placement: props.tooltip?.placement,
  width: props.tooltip?.width,
  disabled: props.tooltip?.disabled || !slots.tooltip,
}));

function handleChange() {
  if (props.disabled) {
    return;
  }

  if (groupContext) {
    groupContext.toggleValue(props.value!);
  } else {
    const newValue = !props.modelValue;
    emit("update:modelValue", newValue);
    emit("change", newValue);
  }
}

// <label> activation forwards a second, identical click to the input, so one pointer press would
// otherwise reach consumers twice. Drop that duplicate and nothing else: keyboard activation and a
// click aimed at the input itself must still pass, and a click on slot content is not ours to eat.
// The flag is cleared on the next task because the forwarded click, when it comes, is dispatched
// synchronously within this one.
function onContainerClick(event: MouseEvent) {
  if (isInsideInteractive.value) {
    return;
  }

  // A disabled control surfaces nothing, as its full-bleed input used to guarantee.
  if (props.disabled) {
    event.stopPropagation();
    return;
  }

  if (event.target !== inputRef.value) {
    forwardExpected = true;
    setTimeout(() => (forwardExpected = false));
    return;
  }

  if (forwardExpected) {
    forwardExpected = false;
    event.stopPropagation();
  }
}

function onClick(event: MouseEvent) {
  if (props.preventDefault) {
    event.preventDefault();
    handleChange();
    // The browser restores the cancelled click's old state after Vue may already have rendered the new one.
    setTimeout(syncInput);
  }
}

function syncInput() {
  if (inputRef.value) {
    inputRef.value.checked = isChecked.value;
    inputRef.value.indeterminate = props.indeterminate;
  }
}
</script>

<style lang="scss" src="./vc-checkbox.scss"></style>
