<template>
  <div class="vc-product-total">
    <div class="vc-product-total__label">
      {{ $t("ui_kit.labels.total") }}
    </div>

    <VcProductPrice :actual-price="actualPrice" :list-price="listPrice" align="end" :disabled="disabled" />
  </div>
</template>

<script setup lang="ts">
interface IProps {
  actualPrice?: VcMoneyType;
  listPrice?: VcMoneyType;
  disabled?: boolean;
}

defineProps<IProps>();
</script>

<style lang="scss" src="./vc-product-total.scss"></style>
