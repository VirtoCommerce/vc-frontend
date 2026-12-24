<template>
  <div class="vc-product-properties">
    <slot />
  </div>
</template>

<script setup lang="ts">
import { provide } from "vue";
import { vcPropertyGroupedKey } from "@/ui-kit/components/atoms/property/vc-property-context";

provide(vcPropertyGroupedKey, true);
</script>

<style lang="scss" src="./vc-product-properties.scss"></style>
