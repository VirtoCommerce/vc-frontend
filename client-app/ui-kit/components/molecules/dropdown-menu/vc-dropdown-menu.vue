<template>
  <VcPopover
    :class="[
      'vc-dropdown-menu',
      {
        'vc-dropdown-menu--disabled': disabled,
      },
    ]"
    :width="computedWidth"
    :placement="placement"
    :offset-options="offsetOptions"
    :z-index="zIndex"
    :disabled="disabled"
    :lazy="lazy"
    :teleport-selector="teleportSelector"
    shadow
    @toggle="$emit('toggle', $event)"
  >
    <template #default="{ toggle, open, close, opened, triggerProps }">
      <div ref="trigger" class="vc-dropdown-menu__trigger">
        <slot name="trigger" v-bind="{ toggle, open, close, opened, triggerProps }" />
      </div>
    </template>

    <template v-if="!disabled" #content="{ close }">
      <VcScrollbar
        vertical
        tag="ul"
        :id="listId"
        :role="listRole"
        :aria-label="listLabel"
        :class="[
          'vc-dropdown-menu__list',
          {
            'vc-dropdown-menu__list--dividers': dividers,
          },
        ]"
        :style="{ '--props-max-height': maxHeight }"
      >
        <slot name="content" v-bind="{ close }" />
      </VcScrollbar>
    </template>
  </VcPopover>
</template>

<script setup lang="ts">
import { useElementBounding } from "@vueuse/core";
import { useTemplateRef, computed } from "vue";

interface IEmits {
  (event: "toggle", value: boolean): void;
}

interface IProps {
  placement?: VcDropdownMenuPlacementType;
  maxHeight?: string;
  offsetOptions?: VcDropdownMenuOffsetOptionsType;
  hover?: boolean;
  disabled?: boolean;
  width?: string;
  zIndex?: number | string;
  dividers?: boolean;
  listRole?: string;
  listId?: string;
  listLabel?: string;
  /** Defer rendering menu content until the menu is first opened (forwarded to VcPopover). */
  lazy?: boolean;
  /** Teleport target selector for the menu content; defaults to the global popover host (forwarded to VcPopover). */
  teleportSelector?: string;
}

defineEmits<IEmits>();

const props = withDefaults(defineProps<IProps>(), {
  placement: "bottom-start",
  offsetOptions: 4,
  dividers: true,
  zIndex: 10,
});

const trigger = useTemplateRef<HTMLDivElement>("trigger");
const { width: triggerWidth } = useElementBounding(trigger);

const computedWidth = computed(() => {
  if (props.width === "trigger") {
    return `${triggerWidth.value}px`;
  }
  return props.width ?? "auto";
});
</script>

<style lang="scss" src="./vc-dropdown-menu.scss"></style>
