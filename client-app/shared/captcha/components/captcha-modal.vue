<template>
  <VcModal
    ref="modal"
    class="captcha-modal"
    :title="$t('shared.captcha.modal.title')"
    icon="shield-check"
    variant="info"
    max-width="28rem"
    test-id="captcha-modal"
  >
    <template #default="{ close }">
      <div class="captcha-modal__body">
        <p class="captcha-modal__text">
          {{ $t("shared.captcha.modal.text") }}
        </p>

        <CaptchaWidget :challenge="challenge" @token="(token) => pass(token, close)" />
      </div>
    </template>

    <template #actions="{ close }">
      <VcButton class="captcha-modal__cancel" variant="outline" @click="close">
        {{ $t("common.buttons.cancel") }}
      </VcButton>
    </template>
  </VcModal>
</template>

<script setup lang="ts">
import { onBeforeUnmount, useTemplateRef } from "vue";
import { useCloseModalOnRouteChange } from "@/shared/modal";
import CaptchaWidget from "./captcha-widget.vue";
import type { CaptchaChallengeType } from "@/core/captcha";

interface IProps {
  challenge: CaptchaChallengeType;
  onPassed: (token: string) => void;
  onDismissed: () => void;
}

const props = defineProps<IProps>();

const modal = useTemplateRef<{ close: () => void }>("modal");

// Leaving the page closes the check; the request that asked for it is refused
useCloseModalOnRouteChange(() => modal.value?.close());

let settled = false;

function pass(token: string, close: () => void): void {
  settled = true;
  props.onPassed(token);
  close();
}

// Closed by the cross, the backdrop, Escape or Cancel: the request that asked for the check is refused
onBeforeUnmount(() => {
  if (!settled) {
    props.onDismissed();
  }
});
</script>

<style lang="scss">
.captcha-modal {
  &__body {
    @apply flex flex-col gap-4;
  }

  &__text {
    @apply text-sm;
  }
}
</style>
