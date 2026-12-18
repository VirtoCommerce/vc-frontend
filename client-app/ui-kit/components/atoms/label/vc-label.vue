<template>
  <component
    :is="forId ? 'label' : 'div'"
    :for="forId"
    :class="[
      'vc-label',
      `vc-label--size--${_size}`,
      {
        'vc-label--error': error,
        'vc-label--auto-size': !size,
      },
    ]"
  >
    <slot />

    <!-- A bound control must announce "required" itself; a voiced asterisk would only repeat it. -->
    <span v-if="required" class="vc-label__asterisk" :aria-hidden="forId ? 'true' : undefined">*</span>
  </component>
</template>

<script setup lang="ts">
import { computed, inject } from "vue";

interface IProps {
  required?: boolean;
  error?: boolean;
  /**
   * Renders a `<label for>` bound to this id instead of a `<div>`. A bound label hides the required asterisk from
   * assistive tech, so the control must expose `required` or `aria-required` itself.
   */
  forId?: string;
  size?: "xs" | "sm" | "md" | "lg";
}

const props = defineProps<IProps>();

const inputContext = inject<VcInputContextType | null>("inputContext", null);

const _size = computed(() => {
  if (props.size) {
    return props.size;
  }

  const inputSize = inputContext?.size.value;

  if (inputSize === "xs") {
    return "xs";
  }

  if (inputSize === "sm") {
    return "sm";
  }

  return "md";
});
</script>

<style lang="scss">
.vc-label {
  --color: var(--vc-label-color, theme("colors.neutral.950"));

  @apply mb-0.5 font-bold text-[--color];

  font-size: var(--font-size);
  line-height: var(--line-height);

  &--size {
    @each $size, $step in (xs: xs, sm: sm, md: base, lg: lg) {
      &--#{$size} {
        --font-size: theme("fontSize.#{$step}[0]");
        --line-height: theme("fontSize.#{$step}[1].lineHeight");
      }
    }
  }

  // A `size` prop wins; a label sized by its field or by default reads the tokens first.
  &--auto-size {
    font-size: var(--vc-label-font-size, var(--font-size));
    line-height: var(--vc-label-line-height, var(--line-height));
  }

  &__asterisk {
    @apply ms-px text-danger;
  }
}
</style>
