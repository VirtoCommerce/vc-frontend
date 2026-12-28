<template>
  <!-- Why a module's checkout guard holds Place order (e.g. terms to accept), next to the button. -->
  <VcAlert
    v-for="reason in blockReasons"
    :key="reason"
    color="warning"
    size="sm"
    variant="solid-light"
    class="mt-4"
    icon
    data-test-id="place-order-hint"
  >
    {{ reason }}
  </VcAlert>
</template>

<script setup lang="ts">
import { useCheckoutGuards } from "@/shared/checkout/composables/useCheckoutGuards";

const { blockReasons } = useCheckoutGuards();
</script>
