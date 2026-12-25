<template>
  <BankCardSection class="hosted-card-form">
    <slot name="card-number" />

    <slot name="cardholder" field-class="hosted-card-form__cardholder" />

    <div class="hosted-card-form__row">
      <slot name="expiration-date" field-class="hosted-card-form__short-field" />

      <slot name="security-code" field-class="hosted-card-form__short-field" />
    </div>
  </BankCardSection>
</template>

<script setup lang="ts">
import BankCardSection from "./bank-card-section.vue";

interface IFieldSlotProps {
  /** Places the slotted field in the form's layout: put it on the field's root. */
  fieldClass: string;
}

interface ISlots {
  "card-number"(): unknown;
  cardholder(props: IFieldSlotProps): unknown;
  "expiration-date"(props: IFieldSlotProps): unknown;
  "security-code"(props: IFieldSlotProps): unknown;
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
