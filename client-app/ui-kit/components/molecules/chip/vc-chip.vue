<template>
  <span
    :draggable="draggable && !disabled"
    :data-test-id="dataTestId"
    :class="[
      'vc-chip',
      `vc-chip--size--${canonicalSize}`,
      `vc-chip--color--${color}`,
      `vc-chip--${canonicalVariant}--${color}`,
      {
        'vc-chip--disabled': disabled,
        'vc-chip--clickable': clickable,
        'vc-chip--closable': closable,
        'vc-chip--rounded': rounded,
        'vc-chip--truncate': truncate,
        'vc-chip--nowrap': nowrap && !truncate,
      },
    ]"
  >
    <component
      :is="componentTag"
      v-bind="rootAttrs"
      class="vc-chip__content"
      :disabled="clickable && disabled"
      @click="clickable && !disabled ? $emit('click') : null"
    >
      <VcIcon v-if="icon" :name="icon" class="vc-chip__icon" />

      <slot />
    </component>

    <button
      v-if="closable"
      :disabled="disabled"
      type="button"
      class="vc-chip__close-button"
      :aria-label="closeAriaLabel"
      @click.stop="$emit('close')"
    >
      <slot name="close-icon">
        <VcIcon name="delete-2" />
      </slot>
    </button>
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { getColorValue } from "@/ui-kit/utilities";
import { resolveVariant } from "../../../utilities/variant-compat";
import type { RouteLocationRaw } from "vue-router";

interface IEmits {
  (event: "click"): void;
  (event: "close"): void;
}

interface IRootAttrs {
  type?: string;
  disabled?: boolean;
  tabindex?: string | number;
  to?: RouteLocationRaw | null;
  href?: string;
  target?: "_self" | "_blank";
}

interface IProps {
  color?: VcChipColorType;
  variant?: VcChipVariantType;
  size?: VcChipSizeType;
  clickable?: boolean;
  closable?: boolean;
  closeButtonAriaLabel?: string;
  disabled?: boolean;
  draggable?: boolean;
  rounded?: boolean;
  truncate?: boolean;
  nowrap?: boolean;
  icon?: string;
  iconColor?: string;
  tabindex?: string | number;
  dataTestId?: string;
  to?: RouteLocationRaw | null;
  externalLink?: string;
  target?: "_self" | "_blank";
}

defineEmits<IEmits>();

const props = withDefaults(defineProps<IProps>(), {
  color: "primary",
  variant: "solid",
  size: "md",
  nowrap: true,
  tabindex: 0,
  to: null,
});

const { t } = useI18n();

const DEFAULT_CHIP_VARIANT: VcChipVariantType = "solid";
const CANONICAL_CHIP_VARIANTS: readonly VcChipVariantType[] = [
  DEFAULT_CHIP_VARIANT,
  "soft",
  "outline",
  "surface",
  "ghost",
  "tonal",
];

const canonicalVariant = computed<VcChipVariantType>(() => {
  const resolved = resolveVariant("VcChip", props.variant);
  return (CANONICAL_CHIP_VARIANTS as readonly string[]).includes(resolved)
    ? (resolved as VcChipVariantType)
    : DEFAULT_CHIP_VARIANT;
});

const DEFAULT_CHIP_SIZE: VcChipSizeType = "md";
const CHIP_SIZES: readonly VcChipSizeType[] = ["sm", DEFAULT_CHIP_SIZE, "lg"];

const canonicalSize = computed<VcChipSizeType>(() =>
  CHIP_SIZES.includes(props.size) ? props.size : DEFAULT_CHIP_SIZE,
);

const isRouterLink = computed(() => !!props.to && props.clickable && !props.disabled);
const isExternalLink = computed(() => !!props.externalLink && props.clickable && !props.disabled);

const componentTag = computed<string>(() => {
  if (isRouterLink.value) {
    return "router-link";
  }

  if (isExternalLink.value) {
    return "a";
  }

  return props.clickable ? "button" : "span";
});

const rootAttrs = computed<IRootAttrs>(() => {
  const attributes: IRootAttrs = {};

  if (componentTag.value === "button") {
    attributes.type = "button";
    attributes.disabled = props.disabled;
    attributes.tabindex = props.tabindex;
  }

  if (componentTag.value === "router-link") {
    attributes.to = props.to;
    attributes.tabindex = props.tabindex;
  }

  if (componentTag.value === "a") {
    attributes.href = props.externalLink;
    attributes.tabindex = props.tabindex;
    attributes.target = props.target;
  }

  return attributes;
});

const closeAriaLabel = computed(() => props.closeButtonAriaLabel ?? t("ui_kit.accessibility.close_chip"));

const _iconColor = computed(() => getColorValue(props.iconColor));
</script>

<style lang="scss">
.vc-chip {
  --props-icon-color: v-bind(_iconColor);
}
</style>

<style lang="scss" src="./vc-chip.scss"></style>
