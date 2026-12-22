<template>
  <div
    :class="[
      'vc-property',
      {
        'vc-property--disabled': disabled,
        'vc-property--grouped': isGrouped,
      },
    ]"
  >
    <div class="vc-property__label">{{ label }}</div>

    <div class="vc-property__dots"></div>

    <div class="vc-property__value">
      <slot>{{ value }}</slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import { inject } from "vue";
import { vcPropertyGroupedKey } from "./vc-property-context";

interface IProps {
  label: string;
  value?: string | number | boolean | null;
  disabled?: boolean;
}

defineProps<IProps>();

/**
 * Inside a parent that groups properties (VcProductProperties provides it) the root carries `--grouped`, so a design
 * can draw grouped properties its own way; classic draws them as usual.
 */
const isGrouped = inject(vcPropertyGroupedKey, false);
</script>

<style lang="scss" src="./vc-property.scss"></style>
