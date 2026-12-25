<template>
  <div class="captcha-widget">
    <!-- The live regions stay in the page while empty: screen readers announce only what changes inside an existing one -->
    <div ref="messages" class="captcha-widget__messages" tabindex="-1">
      <output class="captcha-widget__status">
        <VcLoaderWithText v-if="isLoading" class="captcha-widget__loader" :text="$t('shared.captcha.widget.loading')" />
      </output>

      <div role="alert">
        <VcAlert v-if="hasError" class="captcha-widget__error" color="danger" size="sm" variant="soft" icon>
          {{ $t("shared.captcha.widget.load_error") }}

          <template #actions>
            <VcButton size="xs" variant="outline" @click="retry">
              {{ $t("shared.captcha.widget.retry") }}
            </VcButton>
          </template>
        </VcAlert>
      </div>
    </div>

    <!-- Test provider: the backend accepts these tokens only when the Simulator is enabled in its settings -->
    <div v-if="isSimulator" class="captcha-widget__simulator">
      <VcButton
        class="captcha-widget__simulator-button"
        prepend-icon="check"
        variant="outline"
        full-width
        @click="emitSimulatorToken"
      >
        {{ $t("shared.captcha.widget.simulator_button") }}
      </VcButton>

      <p class="captcha-widget__simulator-note">
        {{ $t("shared.captcha.widget.simulator_note") }}
      </p>
    </div>

    <div v-else v-show="!hasError" ref="container" class="captcha-widget__container" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { useDarkMode } from "@/core/composables";
import { renderCaptchaWidget } from "../utils/providers";
import type { CaptchaWidgetHandleType } from "../utils/providers";
import type { CaptchaChallengeType } from "@/core/captcha";

interface IProps {
  challenge: CaptchaChallengeType;
}

interface IEmits {
  (event: "token", token: string): void;
}

const emit = defineEmits<IEmits>();
const props = defineProps<IProps>();
const { locale } = useI18n();
const { isDark } = useDarkMode();

const container = useTemplateRef<HTMLElement>("container");
const messages = useTemplateRef<HTMLElement>("messages");
const isLoading = ref(false);
const hasError = ref(false);
let widget: CaptchaWidgetHandleType | undefined;
// Each render gets a number: a render that finishes after a newer one started, or after unmount, removes its own widget
let renderGeneration = 0;
let isUnmounted = false;

const isSimulator = computed(() => props.challenge.provider === "Simulator");

function emitSimulatorToken(): void {
  emit("token", `pass:${crypto.randomUUID()}`);
}

async function render(): Promise<void> {
  if (isSimulator.value || !container.value) {
    return;
  }

  const generation = ++renderGeneration;
  widget?.dispose();
  widget = undefined;
  container.value.replaceChildren();
  hasError.value = false;
  isLoading.value = true;

  try {
    const rendered = await renderCaptchaWidget(container.value, props.challenge, {
      language: locale.value,
      theme: isDark.value ? "dark" : "light",
      onToken: (token) => emit("token", token),
      onExpired: () => void render(),
      onError: () => {
        hasError.value = true;
      },
    });

    if (isUnmounted || generation !== renderGeneration) {
      rendered.dispose();
      return;
    }

    widget = rendered;
  } catch {
    if (generation === renderGeneration) {
      hasError.value = true;
    }
  } finally {
    if (generation === renderGeneration) {
      isLoading.value = false;
    }
  }
}

function retry(): void {
  // The button disappears with the error: keep the focus in the dialog, next to the loading message
  messages.value?.focus();
  void render();
}

onMounted(() => void render());

onBeforeUnmount(() => {
  isUnmounted = true;
  widget?.dispose();
});
</script>

<style lang="scss">
.captcha-widget {
  &__messages {
    @apply outline-none;
  }

  &__status {
    @apply block;
  }

  &__loader,
  &__error {
    @apply mb-3;
  }

  &__container {
    @apply flex min-h-16 justify-center;
  }

  &__simulator {
    @apply flex flex-col gap-2;
  }

  &__simulator-note {
    @apply text-xs text-neutral-600;
  }
}
</style>
