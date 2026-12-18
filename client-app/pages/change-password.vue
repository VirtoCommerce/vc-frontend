<template>
  <VcEmptyPage
    class="change-password"
    icon="outline-security"
    image="sign-in.jpg"
    hide-mobile-side
    :status-color="isSucceeded ? 'success' : 'secondary'"
  >
    <div class="change-password__content">
      <VcTypography tag="h1" class="change-password__title">
        {{ $t("pages.change_password.header") }}
      </VcTypography>

      <ChangePasswordForm v-if="!isSucceeded" @succeeded="onSucceeded()" />

      <div v-else class="change-password__message">
        {{ $t("pages.change_password.success_message") }}
      </div>
    </div>
  </VcEmptyPage>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { usePageHead } from "@/core/composables";
import { ChangePasswordForm } from "@/shared/account";
import { openReturnUrl, TabsType, useBroadcast } from "@/shared/broadcast";

const { t } = useI18n();
const broadcast = useBroadcast();

usePageHead({
  title: t("pages.change_password.meta.title"),
});

const isSucceeded = ref(false);

function onSucceeded() {
  isSucceeded.value = true;
  void broadcast.emit(openReturnUrl, undefined, TabsType.ALL);
}
</script>

<style lang="scss">
.change-password {
  &__content {
    @apply w-full;

    @media (width >= theme("screens.sm")) {
      @apply pe-8;
    }

    @media (width >= theme("screens.md")) {
      @apply pe-16;
    }

    @media (width >= theme("screens.lg")) {
      @apply pe-24;
    }
  }

  &__title {
    @apply mb-8;
  }

  &__message {
    @apply text-base;
  }
}
</style>
