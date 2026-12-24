<template>
  <VcWidget
    :size="size"
    :shadow="!noShadow"
    :class="['vc-widget-skeleton', `vc-widget-skeleton--size--${size}`]"
    v-bind="widgetAttrs"
  >
    <template v-if="$slots['header-container']" #header-container>
      <div class="vc-widget-skeleton__header-container">
        <slot name="header-container" />
      </div>
    </template>

    <template v-else-if="head || $slots.header" #header>
      <div class="vc-widget-skeleton__header">
        <slot name="header">
          <div></div>
        </slot>
      </div>
    </template>

    <template v-if="$slots['default-container']" #default-container>
      <div class="vc-widget-skeleton__slot-container">
        <slot name="default-container" />
      </div>
    </template>

    <template v-else #default>
      <div class="vc-widget-skeleton__slot">
        <slot>
          <div v-for="i in [1, 2, 3, 4, 5]" :key="i"></div>
        </slot>
      </div>
    </template>

    <template v-if="$slots['footer-container']" #footer-container>
      <div class="vc-widget-skeleton__footer-container">
        <slot name="footer-container" />
      </div>
    </template>

    <template v-else-if="foot || $slots.footer" #footer>
      <div class="vc-widget-skeleton__footer">
        <slot name="footer">
          <div></div>
        </slot>
      </div>
    </template>
  </VcWidget>
</template>

<script setup lang="ts">
import { omitBy } from "lodash-es";
import { camelize, computed, useAttrs } from "vue";
import type VcWidget from "../widget/vc-widget.vue";

/** Renders a VcWidget; its frame props, classes and listeners pass through, its title, icons and collapsible do not. */
interface IProps {
  head?: boolean;
  foot?: boolean;
  noShadow?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
}

defineOptions({
  inheritAttrs: false,
});

withDefaults(defineProps<IProps>(), {
  size: "md",
});

const WIDGET_CONTENT_PROPS: ReadonlySet<string> = new Set<keyof InstanceType<typeof VcWidget>["$props"]>([
  "title",
  "prependIcon",
  "appendIcon",
  "collapsible",
]);

const attrs = useAttrs();
const widgetAttrs = computed(() => omitBy(attrs, (_, name) => WIDGET_CONTENT_PROPS.has(camelize(name))));
</script>

<style lang="scss" src="./vc-widget-skeleton.scss"></style>
