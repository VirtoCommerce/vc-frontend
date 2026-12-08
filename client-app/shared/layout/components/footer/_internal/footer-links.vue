<template>
  <VcWidget class="footer-links" size="xs" :border="false" :shadow="false">
    <template #header-container>
      <span class="footer-links__header">
        <span class="footer-links__title">{{ linksBlock.title }}</span>
      </span>
    </template>

    <template #default-container>
      <div v-if="linksBlock.children?.length" class="footer-links__list">
        <FooterLink
          v-for="(footerLinkChild, i) in linksBlock.children"
          :key="i"
          :title="footerLinkChild.title"
          :to="footerLinkChild.route"
        />
      </div>
    </template>
  </VcWidget>
</template>

<script setup lang="ts">
import FooterLink from "./footer-link.vue";
import type { ExtendedMenuLinkType } from "@/core/types";

interface IProps {
  linksBlock: ExtendedMenuLinkType;
}

defineProps<IProps>();
</script>

<style lang="scss">
.footer-links {
  --vc-widget-bg-color: transparent;
  --vc-widget-divide-color: var(--footer-top-link-color);

  &__header {
    @apply flex items-center py-1 pe-3 min-h-10;
  }

  &__title {
    @apply flex-grow text-base font-bold uppercase text-[--footer-top-text-color] break-words min-w-0;

    @media (min-width: theme("screens.sm")) {
      @apply text-sm;
    }
  }

  &__list {
    @apply flex flex-col gap-2 pt-1.5 pb-5;

    // A grid below sm: --footer-links-list-columns (default 1) splits the links into columns.
    @media (width < theme("screens.sm")) {
      @apply grid gap-x-6 grid-cols-[repeat(var(--footer-links-list-columns,1),minmax(0,1fr))];
    }

    @media (min-width: theme("screens.sm")) {
      @apply pb-3;
    }
  }
}
</style>
