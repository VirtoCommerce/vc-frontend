<template>
  <VcEmptyPage
    class="forgot-password"
    icon="outline-security"
    image="sign-in.jpg"
    :status-color="isSucceeded ? 'success' : 'secondary'"
  >
    <VcTypography tag="h1" class="forgot-password__title">
      {{ $t("pages.forgot_password.header") }}
    </VcTypography>

    <div v-if="!isSucceeded" class="forgot-password__body">
      <div class="forgot-password__text">
        {{ $t("pages.forgot_password.email_will_be_sended_message") }}
      </div>

      <ForgotPasswordForm @succeeded="onSucceeded()" />
    </div>

    <div v-else class="forgot-password__body">
      <div class="forgot-password__text forgot-password__text--sent">
        {{ $t("pages.forgot_password.reset_link_was_sent_message") }}
      </div>

      <VcButton to="/" min-width="12rem">
        {{ $t("pages.forgot_password.home_button") }}
      </VcButton>
    </div>
  </VcEmptyPage>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { usePageHead } from "@/core/composables";
import { ForgotPasswordForm } from "@/shared/account";

const { t } = useI18n();

usePageHead({
  title: t("pages.forgot_password.meta.title"),
});

const isSucceeded = ref(false);

function onSucceeded() {
  isSucceeded.value = true;
}
</script>

<style lang="scss">
.forgot-password {
  &__title {
    @apply order-first mb-3;
  }

  &__text {
    @apply mb-4 text-base;

    &--sent {
      @apply mb-5;
    }
  }
}
</style>
