<template>
  <section class="footer-links">
    <div class="footer-links__header">
      <span class="footer-links__title">{{ linksBlock.title }}</span>
    </div>

    <div v-if="linksBlock.children?.length" class="footer-links__list">
      <FooterLink
        v-for="(footerLinkChild, i) in linksBlock.children"
        :key="i"
        :title="footerLinkChild.title"
        :to="footerLinkChild.route"
      />
    </div>
  </section>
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
  &__header {
    // The min height counts the border: the 2.5rem row, then the 1px rule.
    @apply flex items-center py-1 pe-3 min-h-[calc(theme(spacing.10)+1px)] border-b border-[--footer-top-link-color];
  }

  &__title {
    @apply flex-grow text-base font-bold uppercase text-[--footer-top-text-color] break-words min-w-0;

    @media (min-width: theme("screens.sm")) {
      @apply text-sm;
    }
  }

  &__list {
    @apply flex flex-col gap-2 pt-1.5 pb-5;

    @media (width < theme("screens.sm")) {
      @apply grid gap-x-6 grid-cols-[repeat(var(--footer-links-list-columns,1),minmax(0,1fr))];
    }

    @media (min-width: theme("screens.sm")) {
      @apply pb-3;
    }
  }
}
</style>
