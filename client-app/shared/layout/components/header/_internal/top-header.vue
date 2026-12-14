<template>
  <header class="top-header" data-test-id="top-header">
    <div class="top-header__ship-to">
      <ShipToSelector />
    </div>

    <div class="top-header__end">
      <!-- Call us block -->
      <div v-if="support_phone_number" class="top-header__call">
        <VcIcon class="top-header__icon" name="phone" size="sm" />

        <span class="top-header__label">
          {{ $t("shared.layout.header.top_header.call_us_label") }}
        </span>

        <a
          class="top-header__phone"
          data-test-id="support-phone-link"
          :href="`tel:${support_phone_number}`"
          tabindex="0"
        >
          {{ support_phone_number }}
        </a>

        <span class="top-header__divider" />
      </div>

      <!-- A signed-in user's status entries end with their own divider, so they come before the contacts link -->
      <div v-if="isAuthenticated" class="top-header__status">
        <ExtensionPointList category="topHeaderStatus" />
      </div>

      <TopHeaderLink to="/contacts" :data-test-id="isAuthenticated ? 'contacts-link' : 'contact-us-link'">
        {{ $t("shared.layout.header.top_header.link_contact_us") }}
      </TopHeaderLink>
    </div>
  </header>
</template>

<script setup lang="ts">
import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { MODULE_XAPI_KEYS } from "@/core/constants/modules";
import { useUser } from "@/shared/account/composables/useUser";
import { ShipToSelector } from "@/shared/ship-to-location";
import TopHeaderLink from "./top-header-link.vue";

const { isAuthenticated } = useUser();
const { getSettingValue } = useModuleSettings(MODULE_XAPI_KEYS.MODULE_ID);

const support_phone_number = getSettingValue(MODULE_XAPI_KEYS.SUPPORT_PHONE_NUMBER);
</script>

<style lang="scss">
.top-header {
  @apply flex h-10 items-center gap-1 border-b border-neutral-300 bg-[--header-top-bg-color] px-5 text-sm text-[--header-top-text-color];

  @media (width >= theme("screens.xl")) {
    @apply gap-3 px-11;
  }

  @media print {
    @apply hidden;
  }

  &__ship-to {
    @apply flex min-w-0 shrink items-center gap-3;
  }

  &__end {
    @apply ms-auto flex min-w-0 shrink-0 items-center;
  }

  &__call {
    @apply flex items-center whitespace-nowrap;
  }

  &__icon {
    --vc-icon-color: theme("colors.primary.500");

    @apply me-1.5;
  }

  &__label {
    @apply font-normal;
  }

  &__phone {
    @apply p-1 font-bold text-[--header-top-link-color];

    &:hover {
      @apply text-[--header-top-link-hover-color];
    }
  }

  &__divider {
    @apply mx-3 h-5 w-px bg-primary;
  }

  &__status {
    @apply flex items-center gap-x-1;

    &:empty {
      @apply hidden;
    }
  }
}
</style>
