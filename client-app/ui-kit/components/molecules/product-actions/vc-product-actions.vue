<template>
  <div v-if="isInMenu">
    <slot />
  </div>

  <div
    v-else
    :class="[
      'vc-product-actions',
      `vc-product-actions--direction--${direction}`,
      {
        'vc-product-actions--background': withBackground,
      },
    ]"
  >
    <slot />
  </div>
</template>

<script setup lang="ts">
import { computed, inject } from "vue";
import { vcMenuListKey } from "@/ui-kit/components/molecules/menu-list/vc-menu-list-context";

interface IProps {
  direction?: "horizontal" | "vertical";
  withBackground?: boolean;
}

withDefaults(defineProps<IProps>(), {
  direction: "horizontal",
});

defineSlots<{
  /** `VcProductActionsButton`s. In a `VcMenuList role="menu"` they are the menu's rows, in a wrapper with no look. */
  default?: () => unknown;
}>();

const menuList = inject(vcMenuListKey, null);
const isInMenu = computed(() => menuList?.listRole.value === "menu");
</script>

<style lang="scss" src="./vc-product-actions.scss"></style>
