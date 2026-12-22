<template>
  <VcScrollbar
    :class="[
      'vc-dialog-content',
      {
        'vc-dialog-content--scrollable': scrollable,
      },
    ]"
    :vertical="scrollable"
  >
    <slot name="container">
      <div class="vc-dialog-content__container">
        <slot />
      </div>
    </slot>
  </VcScrollbar>
</template>

<script setup lang="ts">
interface IProps {
  scrollable?: boolean;
}

withDefaults(defineProps<IProps>(), {
  scrollable: true,
});
</script>

<style lang="scss" src="./vc-dialog-content.scss"></style>
