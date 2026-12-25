<template>
  <header class="minimal-header">
    <router-link class="minimal-header__home" :to="$context.settings.default_return_url ?? '/'">
      <AppLogo class="minimal-header__logo" />
    </router-link>
  </header>
</template>

<script setup lang="ts">
import AppLogo from "../app-logo/app-logo.vue";
</script>

<style lang="scss">
.minimal-header {
  --app-logo-bg-color: var(--header-bottom-bg-color);

  @apply mx-auto flex h-14 items-center bg-[--header-bottom-bg-color] px-6 text-[--header-bottom-text-color] shadow-md;

  inline-size: var(--vc-frame-header-width, 100%);

  @media (width >= theme("screens.lg")) {
    @apply h-auto px-12 py-5;
  }

  @media print {
    @apply shadow-none;
  }

  &__logo {
    @apply h-9;

    @media (width >= theme("screens.lg")) {
      @apply h-12;
    }
  }
}
</style>
