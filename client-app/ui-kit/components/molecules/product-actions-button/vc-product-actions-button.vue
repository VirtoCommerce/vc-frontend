<template>
  <VcMenuItem v-if="isInMenu" color="secondary" :active="active" :disabled="disabled || loading" @click="onClick">
    <template #prepend>
      <VcIcon :name="icon" aria-hidden="true" />
    </template>

    {{ ariaLabel || tooltipText }}
  </VcMenuItem>

  <button
    v-else
    :aria-label="ariaLabel || tooltipText"
    :aria-pressed="ariaPressed !== undefined ? ariaPressed : undefined"
    :aria-busy="loading || undefined"
    :title="tooltipText"
    type="button"
    :class="[
      'vc-product-actions-button',
      `vc-product-actions-button--color--${color}`,
      {
        'vc-product-actions-button--active': active,
        'vc-product-actions-button--disabled': disabled || loading,
        'vc-product-actions-button--loading': loading,
      },
    ]"
    :disabled="disabled || loading"
    @click="onClick"
  >
    <span class="vc-product-actions-button__content">
      <VcIcon :name="icon" :size="iconSize" aria-hidden="true" />
    </span>

    <span v-if="loading" class="vc-product-actions-button__loader">
      <span class="vc-product-actions-button__loader-icon" />
    </span>
  </button>
</template>

<script setup lang="ts">
import { computed, inject, onMounted, onUpdated } from "vue";
import { vcMenuListKey } from "@/ui-kit/components/molecules/menu-list/vc-menu-list-context";
import { createWarnOnce } from "@/ui-kit/utilities";
import VcMenuItem from "../menu-item/vc-menu-item.vue";

interface IEmits {
  (e: "click"): void;
}

/**
 * An icon button. Inside a `VcMenuList role="menu"`, so in a `VcActionMenu` too, it is a `VcMenuItem` with the icon
 * and the label as its text; `class` and `data-*` then land on the row's wrapper.
 */
interface IProps {
  disabled?: boolean;
  loading?: boolean;
  active?: boolean;
  /** The active icon's colour. Not used in a menu. */
  color?: VcProductActionsButtonColorType;
  /** The row's text in a menu when `ariaLabel` is not set. */
  tooltipText?: string;
  /** The row's text in a menu, so change it with the state: a menu row has no `aria-pressed`. */
  ariaLabel?: string;
  /** Not used in a menu. */
  ariaPressed?: boolean;
  icon?: string;
  /** Not used in a menu. */
  iconSize?: VcIconSizeType;
}

const emit = defineEmits<IEmits>();

const props = withDefaults(defineProps<IProps>(), {
  color: "primary",
  tooltipText: "",
  icon: "heart",
});

const menuList = inject(vcMenuListKey, null);
const isInMenu = computed(() => menuList?.listRole.value === "menu");
const warnOnce = createWarnOnce();

const onClick = () => {
  emit("click");
};

function warnAboutText(): void {
  if (isInMenu.value && !props.ariaLabel && !props.tooltipText) {
    warnOnce("[VcProductActionsButton] In a menu the button is a row of text: set `aria-label` or `tooltip-text`.");
  }
}

if (import.meta.env.DEV) {
  onMounted(warnAboutText);
  onUpdated(warnAboutText);
}
</script>

<style lang="scss" src="./vc-product-actions-button.scss"></style>
