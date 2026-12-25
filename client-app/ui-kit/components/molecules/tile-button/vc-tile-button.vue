<template>
  <component
    :is="componentTag"
    v-bind="linkAttrs"
    :type="componentTag === 'button' ? 'button' : undefined"
    :disabled="disabled || undefined"
    :class="['vc-tile-button', `vc-tile-button--${variant}--${color}`, { 'vc-tile-button--disabled': disabled }]"
    @click="onClick"
  >
    <span v-if="$slots.icon || icon" class="vc-tile-button__icon">
      <slot name="icon">
        <VcIcon v-if="icon" :name="icon" />
      </slot>
    </span>

    <span class="vc-tile-button__label">
      <slot />
    </span>
  </component>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { getLinkRel } from "@/ui-kit/utilities";
import type { RouteLocationRaw } from "vue-router";

interface IEmits {
  (event: "click", value: MouseEvent): void;
}

interface IProps {
  /** Icon above the label. */
  icon?: string;
  /** `solid` fills the tile with `color`; `outline` keeps a neutral surface and paints only the icon. */
  variant?: VcTileButtonVariantType;
  color?: VcTileButtonColorType;
  /** Renders a disabled `<button>`, even when `to` or `externalLink` is set. */
  disabled?: boolean;
  /** Renders a `router-link`. */
  to?: RouteLocationRaw | null;
  /** Renders an `<a href>`. */
  externalLink?: string;
  /** Applies to `to` and `externalLink`; `_blank` adds `rel="noopener noreferrer"`. */
  target?: "_self" | "_blank";
}

const emit = defineEmits<IEmits>();

const props = withDefaults(defineProps<IProps>(), {
  variant: "solid",
  color: "primary",
  to: null,
});

defineSlots<{
  /** Tile label. */
  default?: () => unknown;
  /** Content above the label in place of the `icon` prop's icon; `--vc-icon-size` and `--vc-icon-color` still reach a VcIcon put here. */
  icon?: () => unknown;
}>();

const componentTag = computed(() => {
  if (props.disabled) {
    return "button";
  }

  if (props.to) {
    return "router-link";
  }

  if (props.externalLink) {
    return "a";
  }

  return "button";
});

const linkAttrs = computed(() => {
  if (componentTag.value === "button") {
    return {};
  }

  return {
    ...(componentTag.value === "router-link" ? { to: props.to } : { href: props.externalLink }),
    target: props.target,
    rel: getLinkRel(props.target),
  };
});

function onClick(event: MouseEvent): void {
  if (!props.disabled) {
    emit("click", event);
  }
}
</script>

<style lang="scss" src="./vc-tile-button.scss"></style>
