<template>
  <div :class="['vc-carousel-pagination', `vc-carousel-pagination--size--${size}`]"></div>
</template>

<script setup lang="ts">
interface IProps {
  size?: "xs" | "sm" | "md";
}

withDefaults(defineProps<IProps>(), {
  size: "md",
});
</script>

<style lang="scss" src="./vc-carousel-pagination.scss"></style>
