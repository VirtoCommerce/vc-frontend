<template>
  <button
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
interface IEmits {
  (e: "click"): void;
}

interface IProps {
  disabled?: boolean;
  loading?: boolean;
  active?: boolean;
  color?: VcProductActionsButtonColorType;
  tooltipText?: string;
  ariaLabel?: string;
  ariaPressed?: boolean;
  icon?: string;
  iconSize?: VcIconSizeType;
}

const emit = defineEmits<IEmits>();

withDefaults(defineProps<IProps>(), {
  color: "primary",
  tooltipText: "",
  icon: "heart",
});

const onClick = () => {
  emit("click");
};
</script>

<style lang="scss" src="./vc-product-actions-button.scss"></style>
