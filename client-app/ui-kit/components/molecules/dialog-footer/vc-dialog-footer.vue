<template>
  <div class="vc-dialog-footer">
    <slot name="container">
      <div class="vc-dialog-footer__container">
        <slot>
          <VcButton color="secondary" variant="outline" class="mx-auto" @click="$emit('close')">
            {{ $t("ui_kit.buttons.close") }}
          </VcButton>
        </slot>
      </div>
    </slot>
  </div>
</template>

<script setup lang="ts">
interface IEmits {
  (event: "close"): void;
}

defineEmits<IEmits>();
</script>

<style lang="scss" src="./vc-dialog-footer.scss"></style>
