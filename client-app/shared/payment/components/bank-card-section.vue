<template>
  <div class="bank-card-section">
    <div class="bank-card-section__form">
      <slot />
    </div>

    <CardLabels class="bank-card-section__labels" />
  </div>
</template>

<script setup lang="ts">
import CardLabels from "./card-labels.vue";
</script>

<style lang="scss">
.bank-card-section {
  @apply flex flex-col;

  @media (width >= theme("screens.xl")) {
    @apply flex-row;
  }

  &__form {
    @media (width >= theme("screens.xl")) {
      @apply w-2/3;
    }
  }

  &__labels {
    @apply mt-5;
  }
}
</style>
