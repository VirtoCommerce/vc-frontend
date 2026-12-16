<template>
  <Teleport to="body">
    <VcLoaderOverlay v-if="reverting" fixed-spinner data-test-id="back-to-operator-loader">
      {{ $t("shared.layout.header.top_header.switching_back") }}
    </VcLoaderOverlay>
  </Teleport>

  <VcPopover
    v-if="isAuthenticated"
    class="account-menu"
    placement="bottom-end"
    :offset-options="20"
    role="dialog"
    :aria-label="item.title"
    lazy
    shadow
    @toggle="isOpen = $event"
  >
    <template #trigger="{ opened, triggerProps }">
      <HeaderPod
        ref="trigger"
        :opened="opened"
        :aria-label="triggerLabel"
        :title="displayName"
        data-test-id="account-button"
        v-bind="triggerProps"
      >
        <span v-if="initials" class="account-menu__initials" aria-hidden="true">{{ initials }}</span>

        <VcIcon v-else name="user" size="sm" />
      </HeaderPod>
    </template>

    <template #content="{ close }">
      <AccountMenuPanel
        :initials="initials"
        :name="displayName"
        :organization-name="organization?.name"
        :email="user?.email"
        :operator-label="backToOperatorLabel"
        @navigate="close"
        @sign-out="onSignOut(close)"
        @back-to-operator="onBackToOperator(close)"
      />
    </template>
  </VcPopover>

  <VcButton v-else class="account-menu" :to="ROUTES.SIGN_IN.PATH" size="sm" data-test-id="sign-in-link">
    {{ $t("shared.layout.header.link_sign_in") }}
  </VcButton>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { ROUTES } from "@/router/routes/constants";
import { useImpersonate } from "@/shared/account/composables/useImpersonate";
import { useSignMeOut } from "@/shared/account/composables/useSignMeOut";
import { useUser } from "@/shared/account/composables/useUser";
import { usePopoverEscape } from "@/shared/layout/composables/usePopoverEscape";
import AccountMenuPanel from "./account-menu-panel.vue";
import HeaderPod from "./header-pod.vue";
import type { ExtendedMenuLinkType } from "@/core/types";

interface IProps {
  item: ExtendedMenuLinkType;
}

const props = defineProps<IProps>();

const { t } = useI18n();
const { isAuthenticated, user, organization } = useUser();
const { signMeOut } = useSignMeOut();
const { reverting, backToOperatorLabel, backToOperator } = useImpersonate();

const isOpen = ref(false);
const trigger = useTemplateRef<InstanceType<typeof HeaderPod>>("trigger");

usePopoverEscape(() => trigger.value?.$el as HTMLElement | undefined, isOpen);

const displayName = computed(() => user.value?.contact?.fullName || user.value?.userName || "");

// The first letters of the first and the last name; a name without letters, such as a numeric login, has none.
const initials = computed(() => {
  const first = getFirstLetter(user.value?.contact?.firstName);
  const last = getFirstLetter(user.value?.contact?.lastName);

  if (first && last) {
    return `${first}${last}`.toLocaleUpperCase();
  }

  // The first letter of every word, a word being a run of letters, marks and apostrophes, and in a full name hyphens
  // too: "Mary O'Brien" gives M and O, "Smith Anne-Marie" S and A, the login "john-doe" J and D. An email login counts
  // up to its "@", so the domain gives no letter.
  const word = user.value?.contact?.fullName ? /(\p{L})[\p{L}\p{M}'’-]*/gu : /(\p{L})[\p{L}\p{M}'’]*/gu;
  const letters = Array.from(displayName.value.replace(/@.*/u, "").matchAll(word), (match) => match[1]);

  return (letters.length > 1 ? `${letters[0]}${letters.at(-1)}` : letters.join("")).toLocaleUpperCase();
});

// The initials are hidden from assistive technology, so the name says whose menu it is.
const triggerLabel = computed(() =>
  displayName.value
    ? t("shared.layout.header.account_menu.trigger_label", { title: props.item.title, name: displayName.value })
    : props.item.title,
);

function onSignOut(close: () => void): void {
  close();
  void signMeOut();
}

function onBackToOperator(close: () => void): void {
  close();
  void backToOperator();
}

function getFirstLetter(text: string | undefined): string | undefined {
  return text?.match(/\p{L}/u)?.[0];
}
</script>

<style lang="scss">
.account-menu {
  // The design's 10px before the avatar, or a guest's Sign in, whichever item comes before it.
  @apply ms-2.5;

  --vc-popover-bg-color: var(--color-additional-50);
  --vc-popover-padding: theme("spacing.4");

  &__initials {
    @apply text-xs font-bold;
  }
}
</style>
