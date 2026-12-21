<template>
  <!-- Success -->
  <VcEmptyPage
    v-if="emailConfirmed || linkSentSuccessfully"
    class="confirm-email"
    image="email.jpg"
    icon="outline-e-mail"
    :status-color="emailConfirmed ? 'success' : 'secondary'"
  >
    <VcTypography tag="h1" class="confirm-email__title">
      {{ $t("pages.confirm_email.header") }}
    </VcTypography>

    <div class="confirm-email__text">
      <span v-if="linkSentSuccessfully">
        {{ $t("pages.confirm_email.link_sent_successfully_text") }}
      </span>

      <span v-if="emailConfirmed">
        <div class="confirm-email__subtitle">
          {{ $t("pages.confirm_email.subtitle") }}
        </div>

        {{ $t("pages.confirm_email.text") }}
      </span>
    </div>

    <VcButton v-if="linkSentSuccessfully" :to="{ name: 'Home' }" min-width="12rem">
      {{ $t("common.links.home") }}
    </VcButton>

    <VcButton v-else-if="emailConfirmed" :to="{ name: 'SignIn' }" min-width="12rem">
      {{ $t("pages.confirm_email.continue_button") }}
    </VcButton>
  </VcEmptyPage>

  <!-- Error -->
  <VcEmptyPage
    v-else-if="loaded && (!emailConfirmed || !linkSentSuccessfully)"
    class="confirm-email"
    image="email.jpg"
    icon="outline-e-mail"
    status-color="danger"
  >
    <VcTypography tag="h1" class="confirm-email__title">
      {{ $t("pages.confirm_email.header") }}
    </VcTypography>

    <div class="confirm-email__text">
      <span v-if="!emailConfirmed">
        {{ $t("pages.confirm_email.email_confirmation_failed_text") }}
      </span>

      <span v-if="linkSentSuccessfully === false && !captchaError">
        {{ $t("pages.confirm_email.link_sent_error_text") }}
      </span>
    </div>

    <VcAlert
      v-if="captchaError"
      class="confirm-email__captcha-error"
      color="danger"
      size="sm"
      variant="solid-light"
      icon
    >
      {{ captchaError }}
    </VcAlert>

    <VcButton :loading="loading" min-width="12rem" @click="resendLink">
      {{ $t("common.buttons.resend_link") }}
    </VcButton>
  </VcEmptyPage>

  <!-- Loader -->
  <VcLoaderOverlay v-else no-bg />
</template>

<script setup lang="ts">
import { invoke } from "@vueuse/core";
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { CaptchaErrorCode, getCaptchaErrorCode } from "@/core/captcha";
import { usePageHead, useRouteQueryParam } from "@/core/composables";
import { useUser } from "@/shared/account";
import type { CustomIdentityResultType } from "@/core/api/graphql/types";

const { t } = useI18n();

usePageHead({
  title: t("pages.confirm_email.meta.title"),
});

const { confirmEmail, sendVerifyEmail, loading } = useUser();

const userId = useRouteQueryParam<string>("UserId");
const token = useRouteQueryParam<string>("Token");

const loaded = ref(false);
const emailConfirmed = ref(false);
const linkSentSuccessfully = ref<boolean | undefined>();

const captchaError = ref<string>();

async function resendLink(): Promise<void> {
  captchaError.value = undefined;

  try {
    linkSentSuccessfully.value = await sendVerifyEmail(userId.value);
  } catch (error) {
    // The security check was closed, failed or is down: say so on the page, the button sends again
    const captchaCode = getCaptchaErrorCode(error);
    if (!captchaCode) {
      throw error;
    }

    captchaError.value = t(
      captchaCode === CaptchaErrorCode.Unavailable
        ? "common.messages.captcha_unavailable"
        : "common.messages.captcha_failed",
    );
    linkSentSuccessfully.value = false;
  }

  emailConfirmed.value = false;
}

void invoke(async () => {
  const result: CustomIdentityResultType = await confirmEmail({
    userId: userId.value,
    token: token.value,
  });

  emailConfirmed.value = result.succeeded;
  linkSentSuccessfully.value = undefined;
  loaded.value = true;
});
</script>

<style lang="scss">
.confirm-email {
  &__title {
    @apply order-first mb-6;
  }

  &__text {
    @apply mb-10 max-w-md;
  }

  &__captcha-error {
    @apply -mt-4 mb-6 max-w-md;
  }

  &__subtitle {
    @apply mb-2 font-bold;
  }
}
</style>
