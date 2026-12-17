<template>
  <nav ref="root" class="mobile-menu" tabindex="-1" data-test-id="mobile-menu">
    <div class="mobile-menu__head">
      <div class="mobile-menu__brand" data-test-id="mobile-menu-brand">
        <span v-if="organization" class="mobile-menu__organization">
          {{ organization?.name }}
        </span>

        <VcImage v-else :src="$cfg.logo_inverted_image" :alt="$context.storeName" class="mobile-menu__logo" lazy />
      </div>

      <!-- Dark mode toggle -->
      <DarkModeToggle
        :tooltip="false"
        :icon-size="22"
        test-id="mobile-dark-mode-toggle"
        class="mobile-menu__dark-mode"
      />

      <!-- Language block -->
      <LanguageSelector v-if="supportedLanguages.length > 1" />

      <button
        type="button"
        class="mobile-menu__close"
        data-test-id="mobile-menu-close"
        :aria-label="$t('common.buttons.close')"
        @click="$emit('close')"
      >
        <VcIcon name="delete-thin" :size="22" />
      </button>
    </div>

    <section v-if="openedItem" class="mobile-menu__submenu">
      <div class="mobile-menu__content">
        <button
          type="button"
          class="mobile-menu__back"
          data-test-id="mobile-menu-back"
          :aria-label="$t('common.buttons.back')"
          @click="goBack"
        >
          <VcIcon name="arrow-circle-left" size="lg" />
        </button>

        <h2 v-if="openedItem?.title" class="mobile-menu__title">
          {{ openedItem?.title }}
        </h2>

        <MultiOrganisationMenu v-if="openedItem.id === 'contact-organizations'" />

        <SettingsMenu v-else-if="openedItem.id === 'settings'" />

        <DefaultMenu v-else :items="sortedFilteredChildren" @close="$emit('close')" @select-item="selectMenuItem" />

        <!-- view all catalog link -->
        <template v-if="openedItem?.isCatalogItem && openedItem?.route">
          <div class="mobile-menu__divider"></div>

          <a
            v-if="isExternalLink(openedItem.route)"
            class="mobile-menu__view-all"
            :href="openedItem.route as string"
            target="_blank"
            rel="noopener noreferrer"
            @click="$emit('close')"
          >
            {{ $t("shared.layout.header.mobile.view_all_catalog") }}
          </a>

          <router-link v-else class="mobile-menu__view-all" :to="openedItem.route" @click="$emit('close')">
            {{ $t("shared.layout.header.mobile.view_all_catalog") }}
          </router-link>
        </template>
      </div>
    </section>

    <MainMenu v-else :menu-item="homeMenuItem" @close="$emit('close')" @select-item="selectMenuItem" />

    <!-- A tap here closes the menu; the keyboard uses Escape or the close button. -->
    <div ref="overlay" class="mobile-menu__overlay" data-test-id="mobile-menu-overlay" aria-hidden="true" />
  </nav>
</template>

<script setup lang="ts">
import { useEventListener } from "@vueuse/core";
import { computed, onMounted, shallowRef, triggerRef, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { useNavigations } from "@/core/composables";
import { useLanguages } from "@/core/composables/useLanguages";
import { getLinkAttr } from "@/core/utilities";
import { useUser } from "@/shared/account";
import type { ExtendedMenuLinkType } from "@/core/types";
import type { RouteLocationRaw } from "vue-router";
import DarkModeToggle from "@/shared/layout/components/header/_internal/dark-mode-toggle.vue";
import DefaultMenu from "@/shared/layout/components/header/_internal/mobile-menu/menus/default-menu.vue";
import MainMenu from "@/shared/layout/components/header/_internal/mobile-menu/menus/main-menu.vue";
import MultiOrganisationMenu from "@/shared/layout/components/header/_internal/mobile-menu/menus/multi-organisation-menu.vue";
import SettingsMenu from "@/shared/layout/components/header/_internal/mobile-menu/menus/settings-menu.vue";
import LanguageSelector from "@/shared/layout/components/language-selector/language-selector.vue";

interface IEmits {
  (event: "close"): void;
}

const emit = defineEmits<IEmits>();

const root = useTemplateRef("root");
const overlay = useTemplateRef("overlay");

// On the elements, not in the template: a handler there trips vuejs-accessibility/no-static-element-interactions.
useEventListener(overlay, "click", () => {
  emit("close");
});

useEventListener(root, "keydown", (event: KeyboardEvent) => {
  // An open control (the language list) takes its own Escape first.
  if (event.key === "Escape" && !root.value?.querySelector('[aria-expanded="true"]')) {
    emit("close");
  }
});

const { t } = useI18n();

const { supportedLanguages } = useLanguages();
const { isAuthenticated, organization, isCorporateMember, isMultiOrganization } = useUser();
const { mobilePreSelectedMenuItem } = useNavigations();
const homeMenuItem = computed<ExtendedMenuLinkType>(() =>
  isAuthenticated.value
    ? {
        route: { name: "Dashboard" },
        title: t("shared.layout.header.mobile.account_menu.dashboard"),
        icon: "view-grid",
      }
    : {
        route: "/",
        title: t("shared.layout.header.menu.home"),
        icon: "dashboard-2",
      },
);

function isExternalLink(link?: RouteLocationRaw) {
  return "externalLink" in getLinkAttr(link);
}

const openedMenuItemsStack = shallowRef<ExtendedMenuLinkType[]>([]);

const openedItem = computed<ExtendedMenuLinkType | undefined>(
  () => openedMenuItemsStack.value[openedMenuItemsStack.value.length - 1],
);

const sortedFilteredChildren = computed(() => {
  const sortedChildren = (openedItem.value?.children || [])
    .slice()
    .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
  return sortedChildren.filter(canShowItem);
});

function canShowItem(item: ExtendedMenuLinkType) {
  if (item.id === "addresses" && isCorporateMember.value) {
    return false;
  }
  return !(item.id === "contact-organizations" && !isMultiOrganization.value);
}

function goBack() {
  openedMenuItemsStack.value.pop();
  triggerRef(openedMenuItemsStack);
}

function goMainMenu() {
  openedMenuItemsStack.value = [];
  triggerRef(openedMenuItemsStack);
}

function selectMenuItem(item: ExtendedMenuLinkType) {
  if (!item.children) {
    return;
  }
  openedMenuItemsStack.value.push(item);
  triggerRef(openedMenuItemsStack);
}

onMounted(() => {
  // Escape needs a key target inside the menu: the burger that opened it is outside.
  root.value?.focus({ preventScroll: true });

  goMainMenu();

  if (mobilePreSelectedMenuItem.value) {
    selectMenuItem(mobilePreSelectedMenuItem.value);
  }
});
</script>

<style lang="scss">
.mobile-menu {
  --sidebar-max-width: 430px;
  --vc-radio-button-base-color: var(--mobile-menu-control-color);

  @apply fixed z-50 flex size-full flex-col bg-[--mobile-menu-bg-color] text-[--mobile-menu-text-color];

  // Black in every preset and mode: additional-950 turns light in dark.
  box-shadow: 5px 0 15px 0 rgb(0 0 0 / 0.5);

  @media (width >= theme("screens.md")) {
    @apply max-w-[--sidebar-max-width];
  }

  @media print {
    @apply hidden;
  }

  // A container focused by script: the ring would frame the whole panel.
  &:focus-visible {
    outline: none;
  }

  &__head {
    @apply flex h-16 shrink-0 items-center gap-x-3 px-6;
  }

  &__brand {
    @apply grow pe-6;
  }

  &__organization {
    @apply line-clamp-2 text-xl italic leading-[22px] text-[--mobile-menu-text-color];

    overflow-wrap: anywhere;
  }

  &__logo {
    @apply max-h-9;
  }

  &__dark-mode {
    @apply appearance-none p-2 text-[--mobile-menu-navigation-color];
  }

  &__close {
    --vc-icon-color: var(--mobile-menu-navigation-color);

    @apply -me-4 appearance-none p-4;
  }

  &__submenu {
    @apply grow overflow-y-auto;
  }

  &__content {
    @apply flex flex-col px-10 py-6;
  }

  &__back {
    @apply appearance-none self-start text-[--mobile-menu-navigation-color];
  }

  &__title {
    @apply mt-5 text-2xl uppercase tracking-[0.01em] text-[--mobile-menu-text-color];
  }

  &__divider {
    @apply my-5 h-px bg-gradient-to-r from-accent to-transparent;
  }

  &__view-all {
    @apply text-lg tracking-[0.01em] text-[--mobile-menu-link-active-color];
  }

  &__overlay {
    @apply fixed inset-y-0 end-0 start-[--sidebar-max-width] hidden bg-additional-950/5 backdrop-blur-lg animate-[mobile-menu-fade-in_0.4s_forwards];

    @media (width >= theme("screens.md")) {
      @apply block;
    }
  }
}

@keyframes mobile-menu-fade-in {
  from {
    @apply opacity-0;
  }

  to {
    @apply opacity-100;
  }
}
</style>
