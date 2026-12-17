<template>
  <div
    :class="[
      'vc-input',
      `vc-input--size--${size}`,
      {
        'vc-input--readonly': readonly,
        'vc-input--pointer-modality': readonly && isPointerFocus,
        'vc-input--disabled': disabled,
        'vc-input--error': error,
        'vc-input--no-border': noBorder,
        'vc-input--seamless': seamless,
        'vc-input--center': center,
        'vc-input--truncate': truncate,
      },
    ]"
    v-bind="attrs"
  >
    <VcLabel v-if="label" :for-id="componentId" :required="required" :error="error">
      {{ label }}
    </VcLabel>

    <div class="vc-input__container">
      <div v-if="$slots.prepend" class="vc-input__decorator">
        <slot name="prepend" :focus-input="focusInput" />
      </div>

      <input
        :id="componentId"
        ref="inputElement"
        v-model="model"
        v-bind="{ ...listeners, ...aria }"
        v-maska="mask"
        :type="inputType"
        :name="name"
        :placeholder="placeholder"
        :readonly="readonly"
        :disabled="disabled"
        :min="minValue"
        :max="maxValue"
        :minlength="minlength"
        :maxlength="maxlength"
        :step="stepValue"
        :autocomplete="computedAutocomplete"
        :aria-label="ariaLabel ?? label"
        :aria-describedby="describedById"
        :aria-invalid="invalid"
        :aria-required="ariaRequired"
        :title="browserTooltip === 'enabled' ? message : ''"
        class="vc-input__input"
        :tabindex="tabindex"
        :data-test-id="testIdInput"
        @keydown="keyDown($event)"
        @click.stop="inputClick"
        @blur="$emit('blur', $event)"
        @focus="$emit('focus', $event)"
      />

      <div v-if="clearable && model && !disabled && !readonly" class="vc-input__decorator">
        <VcButton
          :disabled="disabled"
          :aria-label="clearButtonAriaLabel || $t('ui_kit.buttons.clear')"
          type="button"
          icon="delete-thin"
          color="neutral"
          variant="ghost"
          class="vc-input__clear"
          :icon-size="getInputClearIconSize(size)"
          @keydown.enter.stop.prevent
          @keyup.enter.stop.prevent="clear"
          @click.stop="clear"
        />
      </div>

      <div v-if="type === 'password' && !hidePasswordSwitcher" class="vc-input__decorator">
        <VcButton
          :disabled="disabled"
          :aria-label="$t('ui_kit.buttons.show_hide_password')"
          type="button"
          :icon="passwordVisibilityIcon"
          variant="surface"
          :icon-size="size === 'md' ? '1.5rem' : '1.25rem'"
          class="vc-input__password-button"
          @click="togglePasswordVisibility"
        />
      </div>

      <div v-if="$slots.append" class="vc-input__decorator">
        <slot name="append" :focus-input="focusInput" />
      </div>
    </div>

    <VcInputDetails
      v-if="!hideDetails"
      :id="counter || message ? detailsId : undefined"
      :show-empty="showEmptyDetails"
      :counter="counter"
      :message="message"
      :error="error"
      :text-length="textLength"
      :max-length="maxlength"
      :single-line="singleLineMessage"
    />
  </div>
</template>

<script setup lang="ts" generic="T extends string | number | null">
import { vMaska } from "maska/vue";
import { provide, computed, ref, useTemplateRef } from "vue";
import { useAttrsOnly, useComponentId, useFocusModality, useListeners } from "@/ui-kit/composables";
import { getInputButtonSize, getInputClearIconSize } from "@/ui-kit/utilities";
import { provideButtonContext } from "../button/vc-button-context";
import type { MaskOptions } from "maska";
import type { AriaAttributes } from "vue";

export interface IProps {
  modelModifiers?: Record<string, boolean>;
  autocomplete?: string;
  readonly?: boolean;
  disabled?: boolean;
  /** Draws the label's asterisk and exposes `aria-required`, unless `aria["aria-required"]` is "true" or "false" (any case). No native validation. */
  required?: boolean;
  name?: string;
  ariaLabel?: string;
  label?: string;
  placeholder?: string;
  message?: string;
  singleLineMessage?: boolean;
  /** Visual error state. Also exposes `aria-invalid`, unless `aria["aria-invalid"]` overrides it. */
  error?: boolean;
  noBorder?: boolean;
  seamless?: boolean;
  hidePasswordSwitcher?: boolean;
  showEmptyDetails?: boolean;
  hideDetails?: boolean;
  counter?: boolean;
  min?: string | number;
  max?: string | number;
  step?: string | number;
  minlength?: string | number;
  maxlength?: string | number;
  center?: boolean;
  truncate?: boolean;
  type?:
    | "text"
    | "password"
    | "number"
    | "email"
    | "search"
    /** @deprecated Use VcDatePicker (or VcDateInput for input-only) instead. */
    | "date";
  size?: VcInputSizeType;
  clearable?: boolean;
  /** Accessible name of the clear button. Default "Clear"; name the field when two clearable fields sit side by side. */
  clearButtonAriaLabel?: string;
  browserTooltip?: "enabled" | "disabled";
  selectOnClick?: boolean;
  testIdInput?: string;
  /** Attributes for the native input. A focused input with `aria-expanded: "true"` (a popup the field controls is open) draws the focus ring, even after a mouse click; never when `seamless`. */
  aria?: Record<string, string | number | null>;
  disableAutocomplete?: boolean;
  tabindex?: string | number;
  mask?: string | MaskOptions;
}

defineOptions({
  inheritAttrs: false,
});

const emit = defineEmits<{
  (event: "clear"): void;
  (event: "blur", blurEvent: FocusEvent): void;
  (event: "focus", focusEvent: FocusEvent): void;
}>();

const props = withDefaults(defineProps<IProps>(), {
  type: "text",
  size: "md",
  browserTooltip: "disabled",
  tabindex: 0,
  hideDetails: false,
  seamless: false,
});

if (import.meta.env.DEV && props.type === "date") {
  // eslint-disable-next-line no-console
  console.warn('VcInput: type="date" is deprecated. Use VcDatePicker (or VcDateInput for input-only) instead.');
}

const LIMITED_TYPES: IProps["type"][] = ["number", "date"];

const componentId = useComponentId("input");
const detailsId = componentId + "-details";
const { isPointerFocus } = useFocusModality();
const listeners = useListeners();
const attrs = useAttrsOnly();

// mergeProps assigns unconditionally, so this later binding would erase a forwarded aria-describedby.
const describedById = computed<string | undefined>(() => {
  const forwarded = props.aria?.["aria-describedby"];
  const forwardedId = typeof forwarded === "string" ? forwarded : undefined;
  const ownId = !props.hideDetails && (props.counter || props.message) ? detailsId : undefined;
  return [ownId, forwardedId].filter(Boolean).join(" ") || undefined;
});

// Per ARIA an empty aria-invalid means NOT invalid, so treat it as no override; any other
// unrecognised token means "true".
const invalid = computed<AriaAttributes["aria-invalid"]>(() => {
  const override = props.aria?.["aria-invalid"];

  if (override == null || override === "") {
    return props.error ? "true" : undefined;
  }

  return override === "false" || override === "grammar" || override === "spelling" ? override : "true";
});

// Not native `required`: forms validate through their schema, and the browser's own bubbles must not appear.
const ariaRequired = computed<AriaAttributes["aria-required"]>(() => {
  const override = String(props.aria?.["aria-required"]).toLowerCase();

  // aria-required takes only true/false; any other value is ignored, so `required` decides.
  if (override === "true" || override === "false") {
    return override;
  }

  return props.required ? "true" : undefined;
});

const computedAutocomplete = computed(() => {
  if (props.disableAutocomplete) {
    return "none";
  }

  return props.autocomplete;
});

const inputElement = useTemplateRef("inputElement");
const inputType = computed(() => (props.type === "password" && isPasswordVisible.value ? "text" : props.type));

defineExpose({ inputElement });

const model = defineModel<T>({
  set(value) {
    if (props.disabled) {
      return;
    }

    return !(props.type === "number" && value === "") ? value : undefined;
  },
});

const textLength = computed(() => String(model.value ?? "").length);

const _size = computed(() => props.size);

const minValue = computed(() => (LIMITED_TYPES.includes(props.type) ? props.min : undefined));
const maxValue = computed(() => (LIMITED_TYPES.includes(props.type) ? props.max : undefined));
const stepValue = computed(() => (props.type === "number" ? props.step : undefined));

const isPasswordVisible = ref<boolean>(false);
const passwordVisibilityIcon = computed<string>(() => (isPasswordVisible.value ? "eye-off" : "eye"));

function togglePasswordVisibility() {
  isPasswordVisible.value = !isPasswordVisible.value;
  focusInput();
}

function focusInput() {
  if (inputElement.value) {
    inputElement.value.focus();
    setTimeout(() => {
      if (inputElement.value?.type !== "date") {
        const len = inputElement.value?.value.length ?? 0;
        inputElement.value?.setSelectionRange(len, len);
      }
    }, 0);
  }
}

function clear() {
  model.value = undefined;
  focusInput();
  emit("clear");
}

// Workaround to fix Safari bug
function keyDown(event: KeyboardEvent) {
  if (props.type === "number") {
    const allowedCharacter = /(^\d*$)|(Backspace|Tab|Delete|ArrowLeft|ArrowRight|ArrowUp|ArrowDown)/;
    if (!allowedCharacter.test(event.key)) {
      event.preventDefault();
    }
  }
}

function inputClick() {
  if (inputElement.value && props.selectOnClick) {
    inputElement.value.select();
  }
}

provide<VcInputContextType>("inputContext", {
  size: _size,
});

provideButtonContext(() => ({ size: getInputButtonSize(props.size) }));
</script>

<style lang="scss">
@use "@/ui-kit/styles/field-size" as *;
@use "@/ui-kit/styles/focus-ring" as *;

.vc-input {
  $sizeXs: "";
  $sizeSm: "";
  $sizeMd: "";

  $readonly: "";
  $pointerModality: "";
  $disabled: "";
  $error: "";
  $noBorder: "";
  $seamless: "";
  $center: "";
  $truncate: "";

  --color: var(--vc-input-base-color, theme("colors.primary.500"));

  --radius: var(--vc-input-radius, var(--vc-radius, 0.5rem));
  --vc-button-radius: calc(var(--radius) - 2px);

  @include field-label-properties;

  @apply flex flex-col;

  &--size {
    @include field-size-properties;

    &--xs {
      $sizeXs: &;
    }

    &--sm {
      $sizeSm: &;
    }

    &--md {
      $sizeMd: &;
    }
  }

  &--readonly {
    $readonly: &;
  }

  &--pointer-modality {
    $pointerModality: &;
  }

  &--disabled {
    $disabled: &;
  }

  &--error {
    $error: &;

    --color: var(--vc-input-error-color, theme("colors.danger.500"));
  }

  &--no-border {
    $noBorder: &;
  }

  &--seamless {
    $seamless: &;
  }

  &--center {
    $center: &;
  }

  &--truncate {
    $truncate: &;
  }

  &__container {
    @apply flex items-stretch p-0.5 border border-neutral-400 rounded-[--radius] bg-additional-50 select-none;

    // Unset without the knob, so the container keeps inheriting its cursor.
    cursor: var(--vc-input-cursor);

    height: var(--height);
    font-size: var(--text-size);
    line-height: var(--line-height);

    // Expanded rings only with focus, so an always-open inline list does not; `:where` keeps the focus-visible weight.
    &:has(input:focus-visible),
    &:has(input:where([aria-expanded="true"]):focus) {
      @include focus-ring;
    }

    // A read-only field takes no typing, so a mouse click on it is not a reason to ring; an open popup still is.
    #{$pointerModality} &:not(:has(input[aria-expanded="true"])) {
      @apply outline-none;
    }

    #{$error} & {
      @apply border-[--color] text-[--color];
    }

    #{$disabled} &,
    &:has(input:disabled) {
      @apply bg-neutral-50 cursor-not-allowed;
    }

    #{$noBorder} & {
      @apply border-none;
    }

    #{$seamless} & {
      @apply border-0 bg-transparent p-0;

      // Mirrors the container's own focus rule: #2468 made it an outline, and ring-0 cancels box-shadow.
      &:has(input:focus-visible),
      &:has(input[aria-expanded="true"]) {
        @apply outline-none;
      }

      // Outspecifies the disabled fill above: :has() lands at (0,2,1), a bare seamless rule at (0,2,0).
      &:has(input:disabled) {
        @apply bg-transparent;
      }
    }

    #{$seamless}#{$sizeXs} &,
    #{$seamless}#{$sizeSm} &,
    #{$seamless}#{$sizeMd} & {
      height: auto;
    }
  }

  &__decorator {
    @apply flex-none flex items-center max-w-[50%] h-full;

    #{$disabled} &,
    &:disabled {
      @apply cursor-not-allowed;
    }
  }

  &__input {
    @apply relative m-px bg-transparent rounded-[3px] leading-none w-full min-w-0 appearance-none font-normal;

    padding-inline: var(--vc-input-padding-x, theme("padding.2"));
    cursor: var(--vc-input-cursor, auto);

    &::-webkit-search-cancel-button {
      @apply appearance-none;
    }

    &::-webkit-calendar-picker-indicator {
      @apply hidden;
    }

    &::-moz-calendar-picker-indicator {
      @apply hidden;
    }

    &[type="date"] {
      @apply -me-8;

      clip-path: inset(0 2rem 0 0);
    }

    // Restates preflight's Firefox number reset, which `appearance-none` above outranks.
    &[type="number"] {
      -moz-appearance: textfield;
    }

    &:focus {
      @apply outline-none;
    }

    #{$disabled} &,
    &:disabled {
      @apply text-neutral-500 cursor-not-allowed;
    }

    &:autofill {
      // The autofill fill is an inset shadow on this box, so its corners follow the field's: the radius less the 4px
      // a bordered field puts around this box (its 1px margin, the container's 2px padding and 1px border).
      border-radius: max(0px, calc(var(--radius) - 4px));

      &:disabled {
        box-shadow: 0 0 0 1000px var(--color-neutral-200) inset;
        opacity: 0.6;
      }

      &:not(:disabled) {
        box-shadow: 0 0 0 1000px var(--color-additional-50) inset;
      }
    }

    &::placeholder {
      @apply text-neutral-500 font-normal;

      #{$error} & {
        @apply text-danger-500;
      }
    }

    #{$center} & {
      @apply text-center;
    }

    #{$truncate} & {
      @apply truncate;
    }
  }
}
</style>
