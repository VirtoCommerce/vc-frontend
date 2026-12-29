<template>
  <VcProperty
    v-for="property in properties"
    :key="property.name"
    :label="property.label"
    :disabled="disabled || deleted"
  >
    {{ property.value }}
  </VcProperty>

  <VcProperty v-if="vendor" :label="$t('ui_kit.labels.vendor')" :disabled="disabled">
    {{ vendor.name }}
  </VcProperty>
</template>

<script setup lang="ts">
interface IProps {
  properties?: VcPropertyType[];
  vendor?: VcVendorType;
  disabled?: boolean;
  deleted?: boolean;
}

defineProps<IProps>();
</script>
