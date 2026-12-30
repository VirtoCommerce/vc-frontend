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
  /** Mutes the properties and leaves the vendor as it is: the look of a deleted row outside the compact card. */
  deleted?: boolean;
}

defineProps<IProps>();
</script>
