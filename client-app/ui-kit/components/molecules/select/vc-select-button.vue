<template>
  <div
    :class="[
      'vc-select-button',
      `vc-select-button--size--${size}`,
      {
        'vc-select-button--disabled': disabled,
        'vc-select-button--readonly': readonly,
        'vc-select-button--opened': opened,
        'vc-select-button--error': error,
        'vc-select-button--empty': !hasSelection,
      },
    ]"
  >
    <!-- A sibling of the clear button (buttons cannot nest), with role="combobox" because
         `aria-activedescendant` is not allowed on role=button (APG select-only combobox). -->
    <button
      :id="triggerId"
      ref="controlElement"
      type="button"
      role="combobox"
      class="vc-select-button__control"
      :aria-label="accessibleLabel"
      :aria-expanded="opened"
      aria-haspopup="listbox"
      :aria-controls="opened ? listboxId : undefined"
      :aria-activedescendant="activeDescendantId"
      :aria-invalid="error || undefined"
      :aria-required="required || undefined"
      :aria-disabled="disabled || undefined"
      :aria-readonly="readonly || undefined"
      :aria-describedby="detailsId"
      @click.stop="$emit('toggle')"
      @keydown.enter.prevent="$emit('confirm', $event)"
      @keydown.space.prevent="$emit('confirm', $event)"
      @keydown.down.prevent="$emit('navigate', 'down')"
      @keydown.up.prevent="$emit('navigate', 'up')"
      @keydown.home.prevent="$emit('navigate', 'home')"
      @keydown.end.prevent="$emit('navigate', 'end')"
      @keydown.tab="$emit('tab', $event)"
    >
      <span class="vc-select-button__content">
        <slot v-if="hasSelection" name="selected" v-bind="{ item: selectedItem as T, error }" />

        <slot v-else name="placeholder" v-bind="{ error }" />
      </span>
    </button>

    <VcSelectClear
      v-if="clearVisible"
      :size="size"
      :disabled="disabled"
      class="vc-select-button__clear"
      @clear="$emit('clear')"
    />

    <VcIcon v-if="!readonly" class="vc-select-button__icon" :name="opened ? 'chevron-up' : 'chevron-down'" size="xs" />
  </div>
</template>

<script setup lang="ts" generic="T">
import { useTemplateRef } from "vue";
import VcSelectClear from "./vc-select-clear.vue";
import type { ListboxNavigationKeyType } from "@/ui-kit/composables";

defineEmits<IEmits>();

defineProps<IProps<T>>();

// `selected` renders only behind `hasSelection`, so its item is never undefined.
defineSlots<{
  selected?: (props: { item: T; error?: boolean }) => unknown;
  placeholder?: (props: { error?: boolean }) => unknown;
}>();

const controlElement = useTemplateRef<HTMLButtonElement>("controlElement");

defineExpose({
  focus(): void {
    controlElement.value?.focus();
  },
});
</script>

<script lang="ts">
// `generic` makes the generated component type reference these interfaces, and <script setup>
// cannot carry ES exports.
export interface IEmits {
  (event: "toggle"): void;
  (event: "clear"): void;
  (event: "navigate", key: ListboxNavigationKeyType): void;
  (event: "confirm", payload: KeyboardEvent): void;
  (event: "tab", payload: KeyboardEvent): void;
}

export interface IProps<T> {
  /** What the `selected` slot receives: the resolved item, or the selected items in multiple mode. */
  selectedItem?: T;
  hasSelection: boolean;
  size: VcInputSizeType;
  opened: boolean;
  clearVisible: boolean;
  disabled?: boolean;
  readonly?: boolean;
  error?: boolean;
  required?: boolean;
  accessibleLabel?: string;
  triggerId: string;
  listboxId: string;
  detailsId: string;
  activeDescendantId?: string;
}
</script>

<style lang="scss" src="./vc-select-button.scss"></style>
