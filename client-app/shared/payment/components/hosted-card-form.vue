<template>
  <BankCardSection class="hosted-card-form">
    <slot name="card-number" />

    <div class="hosted-card-form__cardholder">
      <slot name="cardholder" />
    </div>

    <div class="hosted-card-form__row">
      <div class="hosted-card-form__short-field">
        <slot name="expiration-date" />
      </div>

      <div class="hosted-card-form__short-field">
        <slot name="security-code" />
      </div>
    </div>
  </BankCardSection>
</template>

<script setup lang="ts">
import BankCardSection from "./bank-card-section.vue";

interface ISlots {
  "card-number"(): unknown;
  cardholder(): unknown;
  "expiration-date"(): unknown;
  "security-code"(): unknown;
}

defineSlots<ISlots>();
</script>

<style lang="scss">
.hosted-card-form {
  &__cardholder {
    @apply mt-3;
  }

  &__row {
    @apply mt-3 flex flex-col gap-x-6 gap-y-3;

    @media (width >= theme("screens.sm")) {
      @apply flex-row;
    }
  }

  &__short-field {
    @apply min-w-32 basis-1/4;
  }
}
</style>
