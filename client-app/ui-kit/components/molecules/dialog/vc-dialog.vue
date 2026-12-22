<template>
  <div
    :id="componentId"
    :class="[
      'vc-dialog',
      `vc-dialog--size--${props.size}`,
      {
        'vc-dialog--dividers': dividers,
      },
    ]"
    @keydown="trapFocus ? onTrapKeydown($event) : undefined"
  >
    <slot />
  </div>
</template>

<script setup lang="ts">
import { provide, toRef } from "vue";
import { useComponentId, useFocusManagement } from "@/ui-kit/composables";
import { provideButtonContext } from "../button/vc-button-context";
import { vcDialogKey } from "./vc-dialog-context";

interface IProps {
  dividers?: boolean;
  width?: string;
  maxHeight?: string;
  size?: VcDialogSizeType;
  autoFocus?: boolean;
  trapFocus?: boolean;
}

const props = withDefaults(defineProps<IProps>(), {
  size: "md",
  autoFocus: true,
});

const componentId = useComponentId("dialog");

const autoFocusRef = toRef(props, "autoFocus");

const trapFocusRef = toRef(props, "trapFocus");

const { onKeydown: onTrapKeydown } = useFocusManagement({
  container: `#${componentId}`,
  autoFocus: autoFocusRef,
  trapFocus: trapFocusRef,
});

const sizeRef = toRef(props, "size");
provide(vcDialogKey, { size: sizeRef });
provideButtonContext(() => ({ size: props.size }));
</script>

<style lang="scss">
.vc-dialog {
  --props-width: v-bind(props.width);
  --props-max-height: v-bind(props.maxHeight);
}
</style>

<style lang="scss" src="./vc-dialog.scss"></style>
