<template>
  <VcFrame class="secure-layout">
    <template #header>
      <SkipToLinks />

      <SecureHeader />

      <PrintPageHead />
    </template>

    <slot />

    <template #footer>
      <AppFooter compact />
    </template>
  </VcFrame>
</template>

<script setup lang="ts">
import AppFooter from "../footer/app-footer.vue";
import PrintPageHead from "../print/print-page-head.vue";
import SkipToLinks from "../skip-to-links/skip-to-links.vue";
import SecureHeader from "./_internal/secure-header.vue";
</script>
