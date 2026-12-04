<template>
  <header
    class="flex h-10 items-center gap-1 border-b border-neutral-300 bg-[--header-top-bg-color] px-5 text-sm text-[--header-top-text-color] xl:gap-3 xl:px-11 print:hidden"
    data-test-id="top-header"
  >
    <div class="flex min-w-0 shrink items-center gap-3">
      <ShipToSelector />
    </div>

    <div class="ms-auto flex min-w-0 shrink-0 items-center">
      <!-- Call us block -->
      <div v-if="support_phone_number" class="flex items-center whitespace-nowrap">
        <VcIcon class="me-1.5 text-primary" name="phone" size="sm" />

        <span class="font-thin">
          {{ $t("shared.layout.header.top_header.call_us_label") }}
        </span>

        <a
          class="p-1 font-bold text-[--header-top-link-color] hover:text-[--header-top-link-hover-color]"
          data-test-id="support-phone-link"
          :href="`tel:${support_phone_number}`"
          tabindex="0"
        >
          {{ support_phone_number }}
        </a>

        <span class="mx-3 h-5 w-px bg-primary" />
      </div>

      <!-- A signed-in user's status entries end with their own divider, so they come before the contacts link -->
      <div v-if="isAuthenticated" class="flex items-center gap-x-1 empty:hidden">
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
