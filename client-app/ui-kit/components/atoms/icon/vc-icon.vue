<template>
  <span
    :class="['vc-icon', sizeClass, { 'vc-icon--outline': isOutline }]"
    :style="style"
    :aria-hidden="ariaHidden"
    :role="role"
    :aria-label="label || undefined"
    v-html="icon"
  ></span>
</template>

<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { getColorValue, loadIconRaw, resolveIcon } from "@/ui-kit/utilities";
import type { IconVariantType } from "@/ui-kit/utilities";

interface IProps {
  name?: string;
  size?: VcIconSizeType;
  color?: string;
  variant?: IconVariantType;
  label?: string;
  strokeWidth?: number;
}

const props = withDefaults(defineProps<IProps>(), {
  name: "document-text",
  color: "",
});

const icon = ref("");
const isOutline = ref(false);

const PRESET_SIZES = new Set(["xxs", "xs", "sm", "md", "lg", "xl", "xxl"]);

const isPreset = computed(() => typeof props.size === "string" && PRESET_SIZES.has(props.size));

const sizeClass = computed(() => (isPreset.value ? `vc-icon--size--${props.size as string}` : ""));

const style = computed(() => {
  const result: Record<string, string> = {};

  if (props.size !== undefined && props.size !== "" && !isPreset.value) {
    result["--size"] = typeof props.size === "number" ? `${props.size}px` : props.size;
  }

  if (props.strokeWidth !== undefined) {
    result["--vc-icon-stroke"] = String(props.strokeWidth);
  }

  return result;
});

const _color = computed(() => getColorValue(props.color));

const ariaHidden = computed(() => (props.label ? undefined : "true"));
const role = computed(() => (props.label ? "img" : undefined));

let latestLoadToken = 0;

async function loadIcon(name?: string, variant?: IconVariantType) {
  const token = ++latestLoadToken;
  const { raw, isOutline: outline } = await loadIconRaw(name, variant);

  if (token !== latestLoadToken) {
    return;
  }

  icon.value = raw;
  isOutline.value = outline;
}

watch(
  () => [props.name, props.variant] as const,
  ([newName, newVariant]) => {
    // sync so --outline class applies before async SVG load resolves, avoiding first-paint flash
    isOutline.value = resolveIcon(newName, newVariant).isOutline;
    void loadIcon(newName, newVariant);
  },
  { immediate: true },
);
</script>

<style lang="scss">
.vc-icon {
  --props-color: v-bind(_color);
}
</style>

<style lang="scss" src="./vc-icon.scss"></style>
