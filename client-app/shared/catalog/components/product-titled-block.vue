<template>
  <div class="product-titled-block">
    <div class="product-titled-block__header">
      <VcShape :icon="icon" class="product-titled-block__icon" />

      <h2 class="product-titled-block__title">{{ title }}</h2>

      <slot name="after" />
    </div>

    <slot />
  </div>
</template>

<script setup lang="ts">
interface IProps {
  icon: string;
  title: string;
}

defineProps<IProps>();
</script>

<style lang="scss">
.product-titled-block {
  @apply space-y-4;

  // A section of a printed sheet: a small label over its content, as a widget prints.
  @media print {
    @apply space-y-1.5 mb-4;
  }

  &__header {
    @apply flex items-center gap-2;

    @media print {
      @apply break-after-avoid;
    }
  }

  &__icon {
    @media print {
      @apply hidden;
    }
  }

  &__title {
    @apply grow text-xl font-bold uppercase text-neutral-950;

    @media print {
      @apply text-xxs tracking-wider text-neutral-600;
    }
  }
}
</style>
