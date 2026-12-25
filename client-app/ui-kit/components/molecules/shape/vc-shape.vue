<template>
  <div class="vc-shape" :style="style">
    <slot>
      <VcIcon v-if="icon" :name="icon" />
    </slot>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useUiKitOptions } from "../../../composables/useUiKitOptions";
import { getIconUrl, getColorValue, isFilenameOnly } from "../../../utilities";

interface IProps {
  size?: string;
  icon?: string;
  iconColor?: string;
  bgColor?: string;
  /** A URL, or a file name the `uiKit` plugin's `image.resolveFileName` turns into one. */
  img?: string;
  /** An icon name used as the mask. Without it the shape takes `--vc-shape-mask-image`, a polygon by default. */
  mask?: string;
}

const props = withDefaults(defineProps<IProps>(), {
  img: "",
});

const { image } = useUiKitOptions();

const imgUrl = computed(() =>
  isFilenameOnly(props.img) ? (image?.resolveFileName?.(props.img) ?? props.img) : props.img,
);

const style = computed(() => ({
  backgroundImage: props.img ? `url("${imgUrl.value}")` : "none",
  maskImage: props.mask ? `url("${getIconUrl(props.mask)}")` : undefined,
}));

const _bgColor = computed(() => getColorValue(props.bgColor));
const _iconColor = computed(() => getColorValue(props.iconColor));
</script>

<style lang="scss">
.vc-shape {
  --props-size: v-bind(props.size);
  --props-bg-color: v-bind(_bgColor);
  --props-icon-color: v-bind(_iconColor);
}
</style>

<style lang="scss" src="./vc-shape.scss"></style>
