<template>
  <div class="promo-text" :class="model.background">
    <div class="promo-text__container">
      <div class="promo-text__title">{{ model.title }}</div>

      <div class="promo-text__subtitle">{{ model.subtitle }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps({
  model: {
    type: Object,
    required: true,
  },

  settings: {
    type: Object,
    required: true,
  },
});
</script>

<style lang="scss">
.promo-text {
  @apply py-10;

  @media (width >= theme("screens.lg")) {
    @apply py-24;
  }

  &__container {
    @apply mx-auto w-full max-w-screen-xl px-14;

    @media (width >= theme("screens.lg")) {
      @apply px-32;
    }
  }

  &__title {
    @apply mb-6 text-center text-2xl font-bold;

    @media (width >= theme("screens.lg")) {
      @apply text-4xl;
    }
  }

  &__subtitle {
    @apply text-center text-base;
  }
}
</style>
