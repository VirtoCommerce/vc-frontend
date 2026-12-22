<template>
  <div
    :class="[
      'vc-alert',
      `vc-alert--${canonicalVariant}--${color}`,
      `vc-alert--size--${size}`,
      {
        'vc-alert--shadow': shadow,
        'vc-alert--actions-end': isActionsEnd(),
      },
    ]"
  >
    <div v-if="icon || $slots['main-icon']" class="vc-alert__icon">
      <slot name="main-icon">
        <VcIcon :name="iconName" />
      </slot>
    </div>

    <div class="vc-alert__content">
      <div v-if="title" class="vc-alert__title">{{ title }}</div>

      <slot />

      <div v-if="$slots.actions && !isActionsEnd()" class="vc-alert__actions vc-alert__actions--bottom">
        <VcButtonContextProvider v-bind="actionButtonContext">
          <slot name="actions" />
        </VcButtonContextProvider>
      </div>
    </div>

    <div v-if="isActionsEnd()" class="vc-alert__actions vc-alert__actions--end">
      <VcButtonContextProvider v-bind="actionButtonContext">
        <slot name="actions" />
      </VcButtonContextProvider>
    </div>

    <div v-if="closable">
      <button
        type="button"
        class="vc-alert__close-button"
        :aria-label="$t('ui_kit.accessibility.close_alert')"
        @click="$emit('close')"
      >
        <slot name="close-icon">
          <VcIcon name="delete-thin" />
        </slot>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, useSlots } from "vue";
import { resolveVariant } from "../../../utilities/variant-compat";
import VcButtonContextProvider from "../button/vc-button-context-provider.vue";

interface IEmits {
  (event: "close"): void;
}

interface IProps {
  color?: VcAlertColorType;
  icon?: boolean | string;
  variant?: VcAlertVariantType;
  size?: VcAlertSizeType;
  title?: string;
  shadow?: boolean;
  closable?: boolean;
  /** Where the `actions` slot renders: under the text, or at the end of the row before the close button. */
  actionsPosition?: VcAlertActionsPositionType;
}

defineEmits<IEmits>();

const props = withDefaults(defineProps<IProps>(), {
  variant: "solid",
  color: "info",
  size: "md",
  actionsPosition: "bottom",
});

const slots = useSlots();

const DEFAULT_ALERT_VARIANT: VcAlertVariantType = "solid";
const CANONICAL_ALERT_VARIANTS: readonly VcAlertVariantType[] = [DEFAULT_ALERT_VARIANT, "soft", "outline", "tonal"];

const canonicalVariant = computed<VcAlertVariantType>(() => {
  const resolved = resolveVariant("VcAlert", props.variant);
  return (CANONICAL_ALERT_VARIANTS as readonly string[]).includes(resolved)
    ? (resolved as VcAlertVariantType)
    : DEFAULT_ALERT_VARIANT;
});

// Only "end" is special: any other value (a typo, a string from settings) falls back to "bottom".
// A function, not a computed: slot presence is not reactive, so a cached value would go stale.
function isActionsEnd(): boolean {
  return !!slots.actions && props.actionsPosition === "end";
}

// Buttons in the actions slot take this look unless they set their own props.
const actionButtonContext = computed<VcButtonContextType>(() => {
  const isSolid = canonicalVariant.value === "solid";

  return {
    size: "xxs",
    color: isSolid ? "accent" : "secondary",
    variant: isSolid ? "surface" : "outline",
  };
});

const iconName = computed<string>(() => {
  const { icon } = props;

  if (icon && typeof icon === "string") {
    return icon;
  }

  switch (props.color) {
    case "danger":
      return "delete";

    case "warning":
      return "exclamation-circle";

    case "success":
      return "check-circle";

    default:
      return "information-circle";
  }
});
</script>

<style lang="scss" src="./vc-alert.scss"></style>
