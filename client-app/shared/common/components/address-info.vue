<template>
  <div class="address-info">
    <div class="address-info__main">
      <span class="address-info__name">{{ address.firstName }} {{ address.lastName }}</span>

      <AddressLine :address="address" />
    </div>

    <div class="address-info__contacts">
      <span v-if="address.phone">
        <span class="address-info__label">{{ $t("common.labels.phone") }}:</span>
        {{ address.phone }}
      </span>

      <span v-if="address.email">
        <span class="address-info__label">{{ $t("common.labels.email") }}:</span>
        {{ address.email }}
      </span>
    </div>

    <slot name="actions" />
  </div>
</template>

<script setup lang="ts">
import AddressLine from "./address-line.vue";
import type { AnyAddressType } from "@/core/types";

interface IProps {
  address: AnyAddressType;
}

defineProps<IProps>();
</script>

<style lang="scss">
.address-info {
  @apply space-y-2;

  &__main {
    @apply flex flex-col;
  }

  &__name {
    @apply font-bold;
  }

  &__contacts {
    @apply flex flex-col;

    &:empty {
      @apply hidden;
    }
  }

  &__label {
    @apply me-1 font-bold;
  }
}
</style>
