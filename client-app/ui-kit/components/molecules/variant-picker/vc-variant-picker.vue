<template>
  <div
    :class="[
      'vc-variant-picker',
      `vc-variant-picker--size--${size}`,
      {
        'vc-variant-picker--active': checked,
        'vc-variant-picker--unavailable': !checked && !isAvailable,
        'vc-variant-picker--square': type === 'color' || type === 'image',
        'vc-variant-picker--card': isCard,
        [`vc-variant-picker--width--${width}`]: width !== 'content',
        'vc-variant-picker--corner-room': !!$slots.corner && !groupContext,
      },
    ]"
  >
    <component :is="isCard ? 'div' : 'label'" class="vc-variant-picker__container">
      <input
        :checked="checked"
        class="vc-variant-picker__input"
        :type="inputType"
        :aria-label="tooltip ?? inputValue"
        :name="name"
        :value="inputValue"
      />

      <VcTooltip
        class="vc-variant-picker__tooltip"
        :disabled="tooltipDisabled"
        :enable-teleport="tooltipEnableTeleport"
        :teleport-selector="tooltipTeleportSelector"
      >
        <template #default="{ triggerProps, tooltipId }">
          <!-- A card is a div: a <button> may hold phrasing content only, and a card's slots may hold blocks. -->
          <component
            :is="isCard ? 'div' : 'button'"
            ref="trigger"
            :type="isCard ? undefined : 'button'"
            class="vc-variant-picker__trigger"
            :role="inputType"
            :aria-checked="String(checked)"
            :tabindex="triggerTabindex"
            :aria-label="accessibleName"
            :aria-labelledby="isCard ? labelId : undefined"
            :data-test-id="testId"
            v-bind="tooltipTriggerEvents(triggerProps, tooltipId)"
            @keydown.enter.prevent="toggleValue"
            @keydown.space.prevent="toggleValue"
            @keydown="groupContext?.onKeydown?.($event)"
            @click="toggleValue"
          >
            <span v-if="type === 'color' && !isMultiColor" class="vc-variant-picker__color" />

            <span
              v-else-if="type === 'color' && isMultiColor"
              class="vc-variant-picker__color-grid"
              :data-count="Math.min(colorsList.length, 4)"
            >
              <span
                v-for="(colorValue, index) in colorsList"
                :key="index"
                class="vc-variant-picker__color-item"
                :style="{ backgroundColor: colorValue }"
              />
            </span>

            <VcImage v-else-if="type === 'image'" :src="image" :alt="displayValue" class="vc-variant-picker__img" />

            <div v-else-if="isCard" class="vc-variant-picker__content">
              <div v-if="$slots.prepend" class="vc-variant-picker__prepend">
                <slot name="prepend" :checked="checked" />
              </div>

              <div class="vc-variant-picker__body">
                <div :id="labelId" class="vc-variant-picker__label">
                  <slot :checked="checked">{{ displayValue }}</slot>
                </div>

                <div v-if="$slots.description" :id="descriptionId" class="vc-variant-picker__description">
                  <slot name="description" :checked="checked" />
                </div>
              </div>

              <div v-if="$slots.append" :id="appendId" class="vc-variant-picker__append">
                <slot name="append" :checked="checked" />
              </div>
            </div>

            <span v-else class="vc-variant-picker__text">
              {{ displayValue }}
            </span>

            <span v-if="$slots.corner" :id="cornerId" class="vc-variant-picker__corner">
              <slot name="corner" :checked="checked" />
            </span>

            <span class="vc-variant-picker__marker">
              <VcIcon name="apply" size="xxs" />
            </span>
          </component>
        </template>

        <template v-if="!tooltipDisabled" #content>
          <slot name="tooltip" :checked="checked">{{ tooltip }}</slot>
        </template>
      </VcTooltip>
    </component>
  </div>
</template>

<script lang="ts" setup>
import { isEqual, omit } from "lodash-es";
import { computed, inject, onBeforeUnmount, onUpdated, provide, ref, useTemplateRef } from "vue";
import { INTERACTIVE_PARENT_KEY } from "@/ui-kit/components/molecules/menu-item/vc-menu-item-context";
import { useComponentId } from "@/ui-kit/composables";
import { getColorValue, serialize } from "@/ui-kit/utilities";
import { Logger } from "@/ui-kit/utilities/logger";

interface IEmits {
  (event: "update:modelValue", value: string | string[]): void;
  (event: "change", value: string | string[]): void;
}

interface IProps {
  /**
   * `card` is a selectable frame around slot content (`default`, `prepend`, `description`, `append`); the other
   * types show `value` as a colour, an image or text.
   */
  type?: VcVariantPickerType;
  modelValue?: string | string[];
  value: string | string[];
  size?: VcVariantPickerSizeType;
  name?: string;
  /**
   * Unset is `false`: pass `is-available` to show a picker as available. While it is not checked, an unavailable
   * picker shows the unavailable look (colour, image and text pickers are struck through, a card draws its frame
   * dashed); a checked picker never does. It stays selectable: the picker has no disabled state.
   */
  isAvailable?: boolean;
  /** Names a colour, image or text picker; describes a card, which its `default` slot names. */
  tooltip?: string;
  tooltipEnableTeleport?: boolean;
  tooltipTeleportSelector?: string;
  /**
   * The trigger's tabindex on its own and in a `multiple` VcVariantPickerGroup (unset: `0`). A single-choice group
   * sets it itself, whatever this prop says: the group is one Tab stop, and the arrow keys move it between the pickers.
   */
  tabindex?: string | number;
  testId?: string;
}

const emit = defineEmits<IEmits>();

const props = withDefaults(defineProps<IProps>(), {
  type: "color",
  size: "md",
});

const slots = defineSlots<{
  /**
   * `type="card"`: the card's content; it names the card. Falls back to the first `value`. Used alone, it fills the
   * card and the card imposes no layout on it; it inherits the font size and weight `size` sets (bold at xxs and xs,
   * black above) and the accent colour. No interactive content (buttons, links, inputs) inside a card.
   */
  default?: (props: { checked: boolean }) => unknown;
  /**
   * `type="card"`: content before the default slot, e.g. a `VcIcon` without `size`: its wrapper sets
   * `--vc-icon-size` by the picker size and `--vc-icon-color` by the checked state. Decorative: it is not announced.
   * A `VcRadioButton` or `VcCheckbox` in this or any other slot of the picker renders as an inert indicator.
   */
  prepend?: (props: { checked: boolean }) => unknown;
  /**
   * `type="card"`: a second line under the default slot, e.g. a `VcProductPrice`; its text size follows the picker
   * size, a `VcProductPrice`'s too. It describes the card.
   */
  description?: (props: { checked: boolean }) => unknown;
  /** `type="card"`: content at the card's end, e.g. a `VcBadge`. It describes the card. */
  append?: (props: { checked: boolean }) => unknown;
  /**
   * Any type: content over the top-end corner, e.g. a `VcBadge` with `size="xs"`. It rises up to 0.5rem above the
   * picker and 0.375rem past its end. A picker on its own keeps that room free; inside VcVariantPickerGroup, at any
   * depth, the group keeps it at its edges and between its direct children. Between pickers you wrap together, your
   * wrapper keeps it: a gap of at least 0.625rem across and 0.75rem between rows, so the content also clears the
   * neighbour's focus ring (0.25rem outside its edge; the checked frame lies inside it).
   * On colour, image and text pickers it sits inside a `<button>`: phrasing, non-interactive content only. It
   * describes the picker.
   */
  corner?: (props: { checked: boolean }) => unknown;
  /** Tooltip content in place of the `tooltip` prop's text. */
  tooltip?: (props: { checked: boolean }) => unknown;
}>();

const CARD_SLOTS = ["default", "prepend", "description", "append"] as const;

const groupContext = inject<VcVariantPickerGroupContextType | null>("variantPickerGroupContext", null);

provide(INTERACTIVE_PARENT_KEY, ref(true));

const modelValue = computed(() => groupContext?.modelValue.value ?? props.modelValue);
const multiple = groupContext?.multiple;
const size = computed(() => groupContext?.size.value ?? props.size);
const type = computed(() => groupContext?.type.value ?? props.type);
const name = computed(() => groupContext?.name.value ?? props.name);

const isCard = computed(() => type.value === "card");
const width = computed(() =>
  type.value === "text" || isCard.value ? (groupContext?.width?.value ?? "content") : "content",
);

const normalizedValue = computed(() => (Array.isArray(props.value) ? props.value : [props.value]));

const colorsList = computed(() => {
  if (type.value !== "color") {
    return [];
  }

  const allColors = normalizedValue.value.map((v) => getColorValue(v)).filter(Boolean);
  return allColors.slice(0, 4);
});

const isMultiColor = computed(
  () => type.value === "color" && Array.isArray(props.value) && colorsList.value.length > 1,
);

const displayValue = computed(() => normalizedValue.value[0]);

const inputType = computed(() => (multiple?.value ? "checkbox" : "radio"));
const inputValue = computed(() => serialize(props.value));

const checked = computed(() => {
  if (!modelValue.value) {
    return false;
  }

  if (multiple?.value) {
    return Array.isArray(modelValue.value) && modelValue.value.some((v) => isEqual(v, props.value));
  }

  return isEqual(modelValue.value, props.value);
});

const color = computed(() => (type.value === "color" && !isMultiColor.value ? colorsList.value[0] : undefined));

const image = computed(() => (type.value === "image" ? displayValue.value : ""));

const tooltipDisabled = computed(() => !props.tooltip && !slots.tooltip);

const trigger = useTemplateRef<HTMLElement>("trigger");
// Not a computed: slots are not reactive.
const hasCorner = ref(!!slots.corner);
const unregister = groupContext?.register?.({ trigger, hasCorner, checked });

onUpdated(() => {
  hasCorner.value = !!slots.corner;
});
onBeforeUnmount(() => unregister?.());

const triggerTabindex = computed(() => {
  if (groupContext?.tabStop && !multiple?.value) {
    return groupContext.tabStop.value === trigger.value ? 0 : -1;
  }

  return props.tabindex ?? 0;
});

const componentId = useComponentId("vc-variant-picker");
const labelId = `${componentId}-label`;
const descriptionId = `${componentId}-description`;
const appendId = `${componentId}-append`;
const cornerId = `${componentId}-corner`;

const accessibleName = computed(() => {
  if (isCard.value) {
    return undefined;
  }

  if (props.tooltip) {
    return props.tooltip;
  }

  if (type.value === "text") {
    return displayValue.value;
  }

  return inputValue.value;
});

if (import.meta.env.DEV) {
  let isWarned = false;

  // Not a watcher: slots are not reactive.
  function warnOnCardSlots(): void {
    const isMisused = !isCard.value && CARD_SLOTS.some((slotName) => !!slots[slotName]);

    if (isMisused && !isWarned) {
      Logger.warn(
        `VcVariantPicker: the default, prepend, description and append slots render only when type is "card"; this picker is type "${type.value}".`,
      );
    }

    isWarned = isMisused;
  }

  warnOnCardSlots();
  onUpdated(warnOnCardSlots);
}

// Called while rendering, so a description, append or corner slot added or removed after mount is followed; a tooltip
// slot is not: `tooltipDisabled` is computed, and slots are not reactive.
function describedBy(tooltipId?: string): string | undefined {
  const ids = [
    isCard.value && slots.description ? descriptionId : undefined,
    isCard.value && slots.append ? appendId : undefined,
    slots.corner ? cornerId : undefined,
    tooltipDisabled.value ? undefined : tooltipId,
  ].filter(Boolean);

  return ids.length ? ids.join(" ") : undefined;
}

function tooltipTriggerEvents(triggerProps: Record<string, unknown>, tooltipId?: string): Record<string, unknown> {
  const events = omit(triggerProps, ["role", "aria-haspopup", "aria-expanded", "aria-controls"]);

  return {
    ...events,
    "aria-describedby": describedBy(tooltipId),
  };
}

function toggleValue(): void {
  const valueToSet = Array.isArray(props.value) ? [...props.value] : props.value;

  if (groupContext) {
    groupContext.toggleValue(valueToSet);
  } else {
    emit("update:modelValue", valueToSet);
    emit("change", valueToSet);
  }
}
</script>

<style lang="scss">
.vc-variant-picker {
  --props-color: v-bind(color);
}
</style>

<style lang="scss" src="./vc-variant-picker.scss"></style>
