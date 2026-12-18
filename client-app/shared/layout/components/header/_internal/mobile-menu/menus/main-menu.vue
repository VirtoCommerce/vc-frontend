<template>
  <Teleport to="body">
    <VcLoaderOverlay v-if="reverting" fixed-spinner data-test-id="mobile-back-to-operator-loader">
      {{ $t("shared.layout.header.top_header.switching_back") }}
    </VcLoaderOverlay>
  </Teleport>

  <section class="main-menu">
    <ul class="main-menu__group" data-test-id="main-menu-group">
      <li>
        <MobileMenuLink :link="menuItem" class="main-menu__link" size="lg" @close="$emit('close')">
          {{ menuItem.title }}
        </MobileMenuLink>
      </li>

      <li v-for="item in mobileMainMenuItems" :key="item.title">
        <ExtensionPoint
          category="mobileMenu"
          :name="item.id"
          :item="item"
          @close="$emit('close')"
          @select-item="$emit('selectItem', item)"
        >
          <template #default="{ extensionProps }">
            <LinkDefault
              :item="item"
              :count="toValue(extensionProps?.count)"
              @close="$emit('close')"
              @select-item="$emit('selectItem', item)"
            />
          </template>
        </ExtensionPoint>
      </li>
    </ul>

    <div class="main-menu__group main-menu__group--account" data-test-id="main-menu-group">
      <template v-if="isAuthenticated">
        <!-- Account -->
        <div class="main-menu__profile">
          <div class="main-menu__avatar">
            <VcImage
              v-if="user.photoUrl"
              :src="user.photoUrl"
              :alt="user.contact?.fullName"
              class="main-menu__photo"
              lazy
            />

            <VcIcon v-else name="user" />
          </div>

          <div class="main-menu__identity">
            <template v-if="operator">
              <span class="main-menu__name">
                {{ operator.contact?.fullName || operator.userName }}
              </span>

              {{ $t("shared.layout.header.top_header.logged_in_as") }}
            </template>

            <span class="main-menu__name">
              {{ user.contact?.fullName || user.userName }}
            </span>
          </div>
        </div>

        <div class="main-menu__actions">
          <button
            v-if="operator"
            type="button"
            class="main-menu__back-to-operator"
            data-test-id="mobile-back-to-operator-button"
            @click="onBackToOperator"
          >
            <VcIcon name="arrow-left" />

            <span>{{ backToOperatorLabel }}</span>
          </button>

          <button
            type="button"
            class="main-menu__logout"
            data-test-id="mobile-account-menu-logout-row"
            @click="signMeOut"
          >
            <VcIcon name="logout" />

            <span>{{ $t("shared.layout.header.link_logout") }}</span>
          </button>
        </div>

        <!-- Account sections -->
        <ul class="main-menu__sections">
          <!-- Registered sections (e.g. Sales Rep hub) always lead, in registration order. Mobile does
               NOT honor `priority` (desktop does): the built-ins below are hardcoded blocks, so there's
               no list to interleave into. Priority-aware mobile is deferred to the mobile-menu redesign.
               See AccountNavigationSectionType.priority. -->
          <li v-for="section in mobileRegisteredAccountSections" :key="section.id">
            <MobileMenuLink :link="section" class="main-menu__link" size="lg" @select="$emit('selectItem', section)">
              {{ section.title }}
            </MobileMenuLink>
          </li>

          <!-- Purchasing -->
          <li>
            <MobileMenuLink
              v-if="mobilePurchasingMenuItem"
              :link="mobilePurchasingMenuItem"
              class="main-menu__link"
              size="lg"
              @select="$emit('selectItem', mobilePurchasingMenuItem!)"
            >
              {{ mobilePurchasingMenuItem.title }}
            </MobileMenuLink>
          </li>

          <!-- Marketing -->
          <li>
            <MobileMenuLink
              v-if="mobileMarketingMenuItem && mobileMarketingMenuItem.children?.length"
              :link="mobileMarketingMenuItem"
              class="main-menu__link"
              size="lg"
              @select="$emit('selectItem', mobileMarketingMenuItem!)"
            >
              {{ mobileMarketingMenuItem.title }}
            </MobileMenuLink>
          </li>

          <!-- Corporate -->
          <li>
            <MobileMenuLink
              v-if="mobileCorporateMenuItem && isCorporateMember"
              :link="mobileCorporateMenuItem"
              class="main-menu__link"
              size="lg"
              @select="$emit('selectItem', mobileCorporateMenuItem!)"
            >
              {{ mobileCorporateMenuItem.title }}
            </MobileMenuLink>
          </li>

          <!-- User -->
          <li>
            <MobileMenuLink
              v-if="mobileUserMenuItem"
              :link="mobileUserMenuItem"
              class="main-menu__link"
              size="lg"
              @select="$emit('selectItem', mobileUserMenuItem!)"
            >
              {{ mobileUserMenuItem.title }}
            </MobileMenuLink>
          </li>
        </ul>
      </template>

      <!-- Unauthorized links -->
      <ul v-else class="main-menu__guest">
        <li>
          <MobileMenuLink
            v-for="item in unauthorizedMenuItems"
            :key="item.title"
            :link="item"
            class="main-menu__link main-menu__link--guest"
            size="lg"
            @close="$emit('close')"
          >
            {{ item.title }}
          </MobileMenuLink>
        </li>
      </ul>

      <!-- Settings link -->
      <MobileMenuLink
        v-if="supportedCurrencies.length > 1"
        :link="settingsMenuItem"
        class="main-menu__link"
        size="lg"
        @select="$emit('selectItem', settingsMenuItem)"
      >
        {{ $t("shared.layout.header.mobile.settings") }}
      </MobileMenuLink>
    </div>
  </section>
</template>

<script setup lang="ts">
import { toValue } from "vue";
import { useI18n } from "vue-i18n";
import { useCurrency, useNavigations } from "@/core/composables";
import { ROUTES } from "@/router/routes/constants";
import { useImpersonate, useSignMeOut, useUser } from "@/shared/account";
import type { ExtendedMenuLinkType } from "@/core/types";
import LinkDefault from "@/shared/layout/components/header/_internal/mobile-menu/link-components/link-default.vue";
import MobileMenuLink from "@/shared/layout/components/header/_internal/mobile-menu/mobile-menu-link.vue";

interface IProps {
  menuItem: ExtendedMenuLinkType;
}

interface IEmits {
  (event: "close"): void;
  (event: "selectItem", item: ExtendedMenuLinkType): void;
}

defineEmits<IEmits>();
defineProps<IProps>();

const { signMeOut } = useSignMeOut();
const { user, operator, isAuthenticated, isCorporateMember } = useUser();
const { reverting, backToOperatorLabel, backToOperator: onBackToOperator } = useImpersonate();
const {
  mobileMainMenuItems,
  mobilePurchasingMenuItem,
  mobileMarketingMenuItem,
  mobileUserMenuItem,
  mobileCorporateMenuItem,
  mobileRegisteredAccountSections,
} = useNavigations();
const { t } = useI18n();
const { supportedCurrencies } = useCurrency();

const unauthorizedMenuItems: ExtendedMenuLinkType[] = [
  { route: { name: ROUTES.SIGN_IN.NAME }, title: t("shared.layout.header.link_sign_in") },
  { route: { name: "SignUp" }, title: t("shared.layout.header.link_register_now") },
];

const settingsMenuItem: ExtendedMenuLinkType = {
  id: "settings",
  icon: "cog",
  children: [{}],
};
</script>

<style lang="scss">
.main-menu {
  @apply grow overflow-y-auto;

  &__group {
    @apply flex flex-col gap-y-2 px-9 py-6;

    &--account {
      @apply border-t border-additional-50/20;
    }
  }

  &__link {
    &--guest {
      --mobile-menu-link-padding-block: theme("spacing[1.5]");
    }
  }

  &__profile {
    @apply my-2 flex flex-row gap-4 text-xl;
  }

  &__avatar {
    @apply flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full ring-2 ring-accent-300;
  }

  &__photo {
    @apply size-12;
  }

  &__identity {
    @apply line-clamp-3 flex flex-wrap items-center gap-x-1 text-[--mobile-menu-text-color];

    overflow-wrap: anywhere;
  }

  &__name {
    @apply font-bold;
  }

  &__actions {
    @apply mb-4 flex justify-between gap-2;
  }

  &__back-to-operator {
    @apply flex items-center gap-1 font-bold text-[--mobile-menu-navigation-color];
  }

  &__logout {
    @apply flex items-center gap-1 font-bold text-[--mobile-menu-link-color];
  }

  &__sections {
    @apply flex flex-col gap-y-2;
  }

  &__guest {
    @apply mb-1;
  }
}
</style>
