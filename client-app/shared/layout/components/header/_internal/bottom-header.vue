<template>
  <div class="bottom-header" :class="{ 'bottom-header--stuck': stuck }" v-bind="getPreviewSectionAttrs(siteHeader?.id)">
    <nav ref="bottomHeader" class="bottom-header__row" :aria-label="$t('shared.layout.header.bottom_header.main_menu')">
      <router-link
        :to="$context.settings.default_return_url ?? '/'"
        :style="logoStyle"
        class="bottom-header__logo-link"
      >
        <AppLogo class="bottom-header__logo" :class="{ 'bottom-header__logo--sized': !!logoWidth }" />
      </router-link>

      <!-- Catalog button -->
      <a
        v-if="isMenuShown"
        ref="showCatalogMenuButton"
        :href="catalogLink"
        type="button"
        class="bottom-header__catalog"
        :aria-label="$t('shared.layout.header.bottom_header.catalog_menu_button')"
        aria-haspopup="menu"
        @click="toggleCatalogDropdown"
        @keydown.enter="toggleCatalogDropdown"
        @keydown.space="toggleCatalogDropdown"
        @keydown.esc="closeCatalogDropdown"
      >
        {{ $t("shared.layout.header.bottom_header.catalog_menu_button") }}

        <VcIcon v-if="catalogMenuItems.length" :name="catalogButtonIcon" size="xs" />
      </a>

      <SearchBar class="bottom-header__search" />

      <ul class="bottom-header__links">
        <li v-for="item in mainMenuItems" :key="item.id" :data-test-id="item.dataTestId">
          <ExtensionPoint category="headerMenu" :name="item.id" :item="item">
            <template #default="{ extensionProps }">
              <LinkDefault :item="item" :count="toValue(extensionProps?.count)" />
            </template>
          </ExtensionPoint>
        </li>
      </ul>
    </nav>

    <!-- Catalog dropdown -->
    <transition
      enter-from-class="bottom-header__dropdown--closed"
      leave-to-class="bottom-header__dropdown--closed"
      enter-active-class="bottom-header__dropdown--moving"
      leave-active-class="bottom-header__dropdown--moving bottom-header__dropdown--leaving"
    >
      <div
        v-if="hasCatalogDropdown && catalogMenuVisible"
        ref="catalogMenuElement"
        class="bottom-header__dropdown"
        :style="catalogDropdownStyle"
      >
        <div class="bottom-header__catalog-scroller" :style="catalogMenuStyle">
          <CatalogMenu
            class="bottom-header__catalog-menu"
            :items="catalogMenuItems"
            @focusout="focusoutDropdown"
            @close="closeCatalogDropdown"
            @select="closeCatalogDropdown"
          />
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { onClickOutside, syncRefs, useElementBounding, useScrollLock } from "@vueuse/core";
import { computed, nextTick, onBeforeUnmount, onDeactivated, ref, shallowRef, toValue, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useNavigations } from "@/core/composables";
import { useUser } from "@/shared/account/composables/useUser";
import { usePreferencesMenu } from "@/shared/layout/composables/usePreferencesMenu";
import { useThemeChrome } from "@/shared/layout/composables/useThemeChrome";
import { getPreviewSectionAttrs } from "@/shared/static-content/sections";
import CatalogMenu from "./catalog-menu.vue";
import SearchBar from "./search-bar/search-bar.vue";
import type { ExtendedMenuLinkType } from "@/core/types";
import type { StyleValue } from "vue";
import AppLogo from "@/shared/layout/components/app-logo/app-logo.vue";
import LinkDefault from "@/shared/layout/components/header/_internal/link-components/link-default.vue";

interface IProps {
  isMenuShown?: boolean;
  /** The header is pinned to the window's top edge; a design may fold the row then. */
  stuck?: boolean;
}

const props = defineProps<IProps>();

// A design may shape the header's plate around the open catalog.
const catalogMenuVisible = defineModel<boolean>("catalogMenuVisible", { default: false });

const router = useRouter();
const { isMultiOrganization } = useUser();
const { hasPreferences } = usePreferencesMenu();
const { logoWidth, logoStyle, iconsMenuLinks, siteHeader } = useThemeChrome();
const { catalogMenuItems, desktopMainMenuItems } = useNavigations();

const iconsMenuItems = computed<ExtendedMenuLinkType[]>(() => {
  if (!iconsMenuLinks.value) {
    return desktopMainMenuItems.value;
  }

  const themeItems = iconsMenuLinks.value.map((link) => {
    const routeName = typeof link.route === "string" ? router.resolve(link.route).name : undefined;
    const builtIn = desktopMainMenuItems.value.find(
      (item) => typeof item.route === "object" && "name" in item.route && item.route.name === routeName,
    );
    return builtIn
      ? { ...builtIn, title: link.title }
      : { ...link, id: typeof link.route === "string" ? link.route : link.title };
  });

  // A built-in item without a route is a control, such as the organization switcher, that no link can stand for.
  const controls = desktopMainMenuItems.value.filter((item) => !item.route);
  const firstLinkIndex = desktopMainMenuItems.value.findIndex((item) => item.route);
  const themeItemsIndex = firstLinkIndex === -1 ? controls.length : firstLinkIndex;

  return [...controls.slice(0, themeItemsIndex), ...themeItems, ...controls.slice(themeItemsIndex)];
});

const bottomHeader = ref<HTMLElement | null>(null);
const catalogMenuElement = shallowRef<HTMLElement | null>(null);
const showCatalogMenuButton = shallowRef<HTMLElement | null>(null);

const { bottom, height: rowHeight } = useElementBounding(bottomHeader);
const route = useRoute();

// The organizations menu is for members of several organizations, the preferences menu for stores that offer a choice;
// otherwise each would leave an empty list item.
const mainMenuItems = computed(() =>
  iconsMenuItems.value.filter(
    (item) =>
      (item.id !== "organizations" || isMultiOrganization.value) && (item.id !== "preferences" || hasPreferences.value),
  ),
);

const hasCatalogDropdown = computed(() => props.isMenuShown && catalogMenuItems.value.length > 0);
const catalogButtonIcon = computed<string>(() => (catalogMenuVisible.value ? "chevron-up" : "chevron-down"));
const catalogMenuStyle = computed<StyleValue | undefined>(() =>
  bottom.value ? { maxHeight: `calc(100vh - ${bottom.value}px)` } : undefined,
);
// The row's height, for a design that paints the open dropdown over the row as well.
const catalogDropdownStyle = computed<StyleValue | undefined>(() =>
  rowHeight.value ? { "--bottom-header-height": `${rowHeight.value}px` } : undefined,
);

const catalogLink = router.resolve({ name: "Catalog" }).fullPath;

onClickOutside(
  catalogMenuElement,
  () => {
    catalogMenuVisible.value = false;
  },
  { ignore: [showCatalogMenuButton] },
);

syncRefs(catalogMenuVisible, useScrollLock(document.body));

async function toggleCatalogDropdown(event: Event) {
  if (!catalogMenuItems.value.length) {
    return;
  }
  event.preventDefault();
  catalogMenuVisible.value = !catalogMenuVisible.value;
  await nextTick();
  if (catalogMenuVisible.value) {
    catalogMenuElement.value?.querySelector("a")?.focus();
  }
}

async function closeCatalogDropdown() {
  catalogMenuVisible.value = false;
  await nextTick();
  showCatalogMenuButton.value?.focus();
}

function focusoutDropdown(payload: FocusEvent) {
  if (payload.relatedTarget !== showCatalogMenuButton.value) {
    void closeCatalogDropdown();
  }
}

watch(route, () => {
  catalogMenuVisible.value = false;
});

// The dropdown can go while open, as when a preview turns the catalog menu off: the open state goes with it.
watch(hasCatalogDropdown, (hasDropdown) => {
  if (!hasDropdown) {
    catalogMenuVisible.value = false;
  }
});

// A header kept alive under a page without it must not leave its menu open or the page unable to scroll.
onDeactivated(() => {
  catalogMenuVisible.value = false;
});

// The open state outlives this header in the parent's model: one swapped for the mobile header must come back closed.
onBeforeUnmount(() => {
  catalogMenuVisible.value = false;
});
</script>

<style lang="scss">
.bottom-header {
  // The colour painted under the logo, for AppLogo; a design that paints another sets --bottom-header-logo-bg-color.
  --app-logo-bg-color: var(--bottom-header-logo-bg-color, var(--header-bottom-bg-color));

  @apply relative bg-[--header-bottom-bg-color] text-[--header-bottom-text-color];

  &__row {
    @apply relative z-[2] flex min-h-[5.5rem] items-center gap-x-5 bg-inherit px-5 py-3;

    @media (width >= theme("screens.xl")) {
      @apply px-12;
    }
  }

  &__logo {
    @apply h-8;

    @media (width >= theme("screens.xl")) {
      @apply h-[2.8rem];
    }

    // Comes after the heights above, so a theme's logo width wins over them at every width.
    &--sized {
      --vc-image-object-fit: contain;
      --vc-image-object-position: left center;

      @apply h-auto max-h-16 w-[--header-logo-width];

      &:where([dir="rtl"], [dir="rtl"] *) {
        --vc-image-object-position: right center;
      }
    }
  }

  &__catalog {
    --vc-icon-color: theme("colors.primary.500");

    @apply flex select-none items-center gap-3 rounded border-2 border-primary px-[0.8rem] py-[0.55rem] text-sm font-bold uppercase tracking-wide text-[--header-bottom-link-color];

    &:hover {
      @apply text-[--header-bottom-link-hover-color];
    }
  }

  &__search {
    @apply flex-[1_0_11rem];
  }

  &__links {
    @apply -mx-2 flex items-center;
  }

  // Its own fill, not inherited from the block: a design that clears the header's fill must not clear the menu's.
  &__dropdown {
    @apply absolute w-full bg-[--header-bottom-bg-color] shadow-md transition-transform duration-200;

    // Where it slides in from and back to, under the row.
    &--closed {
      @apply -translate-y-full;
    }

    &--moving {
      @apply will-change-transform;
    }
  }

  // The menu scrolls in its own box, which holds the height limit: a design can animate the panel's height around it.
  &__catalog-scroller {
    @apply overflow-y-auto;
  }
}
</style>
