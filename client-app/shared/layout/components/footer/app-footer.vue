<template>
  <footer
    id="footer"
    class="app-footer"
    :class="{ 'app-footer--compact': compact }"
    :aria-label="$t('shared.layout.footer.aria_label')"
    v-bind="getPreviewSectionAttrs(siteFooter?.id)"
  >
    <div v-if="!compact" class="app-footer__top">
      <div class="app-footer__brand">
        <AppLogo class="app-footer__logo" />
      </div>

      <nav class="app-footer__links">
        <template v-if="themeFooterColumns">
          <FooterLinks
            v-for="(column, index) in themeFooterColumns"
            :key="column.id ?? index"
            class="app-footer__group"
            :links-block="column"
            v-bind="getPreviewSectionAttrs(column.id)"
          />
        </template>

        <template v-else-if="whiteLabelingFooterLinks?.length">
          <FooterLinks
            v-for="(footerLink, index) in whiteLabelingFooterLinks"
            :key="index"
            class="app-footer__group"
            :links-block="footerLink"
          />
        </template>

        <template v-else>
          <FooterLinks
            v-for="footerLink in footerLinks"
            :key="footerLink.id"
            class="app-footer__group"
            :links-block="footerLink"
          />
        </template>
      </nav>
    </div>

    <div class="app-footer__bottom">
      <span v-if="copyright">{{ copyright }}</span>

      <span v-else>
        {{ $t("shared.layout.footer.version") }} {{ version }}. © {{ new Date().getFullYear() }}
        <strong>{{ $t("shared.layout.footer.company_name") }}</strong>.
        {{ $t("shared.layout.footer.all_rights_reserved") }}
      </span>

      <i18n-t v-if="isCreditShown" keypath="shared.layout.footer.asp_net_e_commerce_platform" tag="span" scope="global">
        <a class="app-footer__credit" href="https://virtocommerce.com" target="_blank" rel="noopener noreferrer">
          {{ $t("shared.layout.footer.by_virto") }}
        </a>
      </i18n-t>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { onMounted } from "vue";
import { useNavigations, useWhiteLabeling } from "@/core/composables";
import { useThemeChrome } from "@/shared/layout/composables/useThemeChrome";
import { getPreviewSectionAttrs } from "@/shared/static-content/sections";
import FooterLinks from "./_internal/footer-links.vue";
import AppLogo from "@/shared/layout/components/app-logo/app-logo.vue";

interface IProps {
  compact?: boolean;
}

const props = defineProps<IProps>();

const { footerLinks: whiteLabelingFooterLinks } = useWhiteLabeling();
const { footerLinks, fetchFooterLinks } = useNavigations();
const { footerColumns: themeFooterColumns, copyright, isCreditShown, siteFooter } = useThemeChrome();

const version = import.meta.env.APP_VERSION;

onMounted(() => {
  if (!props.compact) {
    void fetchFooterLinks();
  }
});
</script>

<style lang="scss">
.app-footer {
  &__top {
    // The colour painted under the logo, for AppLogo; a design that paints another sets --app-footer-logo-bg-color.
    --app-logo-bg-color: var(--app-footer-logo-bg-color, var(--footer-top-bg-color));

    @apply bg-[--footer-top-bg-color] px-10 pb-7 pt-8 text-[--footer-top-text-color];

    @media (width >= theme("screens.sm")) {
      @apply flex gap-14;
    }

    @media (width >= theme("screens.md")) {
      @apply gap-16;
    }

    @media print {
      @apply hidden;
    }
  }

  &__brand {
    @apply mb-5 flex-none;
  }

  &__logo {
    @apply h-11;
  }

  &__links {
    @apply grid grid-cols-2 gap-x-6;

    @media (width >= theme("screens.sm")) {
      @apply grow gap-12;
    }

    @media (width >= theme("screens.md")) {
      @apply grid-cols-3;
    }

    @media (width >= theme("screens.lg")) {
      @apply grid-cols-4;
    }

    @media (width >= theme("screens.xl")) {
      @apply gap-19;
    }

    @media (width >= theme("screens.2xl")) {
      @apply grid-cols-5;
    }
  }

  &__group {
    @media (width < theme("screens.sm")) {
      &:last-child:nth-child(odd) {
        --footer-links-list-columns: 2;

        @apply col-span-full;
      }
    }
  }

  &__bottom {
    @apply flex flex-col items-center justify-between gap-1 bg-[--footer-bottom-bg-color] p-4 text-center text-sm text-[--footer-bottom-text-color];

    @media (width >= theme("screens.md")) {
      @apply flex-row px-6 py-5;
    }

    // Flat on paper, a design's plate too: a design file holds no print rule.
    @media print {
      @apply flex-row rounded-none bg-additional-50 px-0 text-additional-950 shadow-none;

      // A business document (`PRINT_DOCUMENT_ATTRIBUTE`) ends with its own totals and notes.
      [data-print-document] & {
        @apply hidden;
      }
    }
  }

  &__credit {
    @apply font-bold text-[--footer-bottom-link-color];

    &:hover {
      @apply text-[--footer-bottom-link-hover-color];
    }

    @media print {
      @apply text-additional-950;
    }
  }
}
</style>
