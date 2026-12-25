<template>
  <p class="payment-processing-manual">
    {{ $t("shared.payment.manual.text") }}
    <ContactAdministratorLink />.
  </p>
</template>

<script setup lang="ts">
import { ContactAdministratorLink } from "@/shared/common";
</script>

<style lang="scss">
.payment-processing-manual {
  @apply text-center;

  @media (width >= theme("screens.md")) {
    @apply py-10;
  }
}
</style>
