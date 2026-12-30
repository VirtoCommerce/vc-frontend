<template>
  <div class="order-method-info">
    <VcImage :alt="name" :src="logoUrl" class="order-method-info__logo" lazy />

    <span class="order-method-info__name">
      {{ name }}
      <slot />
    </span>
  </div>
</template>

<script setup lang="ts">
interface IProps {
  name?: string;
  logoUrl?: string;
}

defineProps<IProps>();
</script>

<style lang="scss">
.order-method-info {
  @apply flex items-center gap-4 text-base;

  &__logo {
    @apply size-12;

    @media print {
      @apply hidden;
    }
  }

  &__name {
    @apply min-w-0 break-words;
  }
}
</style>
