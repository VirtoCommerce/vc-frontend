<template>
  <div class="payment-methods">
    <div>
      <VcTypography ref="headingRef" tag="h1" tabindex="-1">{{
        $t("shared.payment.saved_cards.page_title")
      }}</VcTypography>

      <p class="payment-methods__subtitle">{{ $t("shared.payment.saved_cards.page_subtitle") }}</p>
    </div>

    <VcWidget size="lg">
      <template #default-container>
        <VcLoaderWithText v-if="loading && !loaded" centered class="payment-methods__loader" />

        <div v-else-if="failed" class="payment-methods__error">
          <VcAlert
            color="danger"
            size="sm"
            variant="soft"
            icon
            role="alert"
            data-test-id="payment-methods-load-error-section"
          >
            {{ $t("shared.payment.saved_cards.load_failed") }}

            <!-- The alert's actions slot gives the button the UI kit look for this alert. -->
            <template #actions>
              <VcButton data-test-id="payment-methods-retry-button" @click="loadCards">
                {{ $t("shared.payment.saved_cards.retry") }}
              </VcButton>
            </template>
          </VcAlert>
        </div>

        <VcEmptyView v-else-if="!methods.length" :text="$t('shared.payment.saved_cards.empty')" icon="credit-card" />

        <ul v-else class="payment-methods__list">
          <SavedCard
            v-for="method in methods"
            :key="method.id"
            ref="cardRefs"
            tabindex="-1"
            :method="method"
            :provider-name="providerName(method.paymentMethodCode)"
            :making-default="busy === `default-${method.id}`"
            :disabled="!!busy"
            @make-default="makeDefault(method.id)"
            @remove="openRemoveModal(method.id)"
          />
        </ul>
      </template>
    </VcWidget>

    <VcWidget
      v-if="formMethods.length || cardMethodsFailed"
      :title="$t('shared.payment.saved_cards.add_title')"
      prepend-icon="plus"
      size="lg"
    >
      <VcAlert
        v-if="cardMethodsFailed"
        color="danger"
        size="sm"
        variant="soft"
        icon
        role="alert"
        data-test-id="payment-methods-forms-error-section"
      >
        {{ $t("shared.payment.saved_cards.forms_load_failed") }}

        <!-- The alert's actions slot gives the button the UI kit look for this alert. -->
        <template #actions>
          <VcButton data-test-id="payment-methods-forms-retry-button" @click="loadCardMethods()">
            {{ $t("shared.payment.saved_cards.retry") }}
          </VcButton>
        </template>
      </VcAlert>

      <div
        v-else-if="formMethods.length > 1"
        class="payment-methods__providers"
        role="radiogroup"
        :aria-label="$t('shared.payment.saved_cards.add_title')"
      >
        <VcRadioButton
          v-for="method in formMethods"
          :key="method.paymentMethodCode"
          v-model="providerCode"
          :value="method.paymentMethodCode"
          name="card-provider"
          size="sm"
          :test-id-input="`card-provider-${method.paymentMethodCode}-option`"
        >
          {{ method.name || method.paymentMethodCode }}
        </VcRadioButton>
      </div>

      <template v-if="provider">
        <AddCardAuthorizeNet
          v-if="provider.paymentMethodCode === AUTHORIZE_NET_PAYMENT_METHOD_CODE"
          :key="provider.paymentMethodCode"
          :method="provider"
          :set-default="setAsDefault"
          @added="onAdded"
        >
          <VcCheckbox v-model="setAsDefault" class="payment-methods__set-default">{{
            $t("shared.payment.saved_cards.set_default")
          }}</VcCheckbox>
        </AddCardAuthorizeNet>

        <template v-else>
          <ExtensionPoint
            :key="provider.paymentMethodCode"
            category="addCardForm"
            :name="provider.paymentMethodCode"
            :payment-method-code="provider.paymentMethodCode"
            :set-default="setAsDefault"
            @added="onAdded"
          />

          <VcCheckbox v-model="setAsDefault" class="payment-methods__set-default">{{
            $t("shared.payment.saved_cards.set_default")
          }}</VcCheckbox>
        </template>
      </template>
    </VcWidget>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { getCardPaymentMethods } from "@/core/api/graphql";
import { usePageHead } from "@/core/composables";
import { DEFAULT_NOTIFICATION_DURATION } from "@/core/constants";
import { Logger } from "@/core/utilities";
import { useExtensionRegistry } from "@/shared/common/composables/extensionRegistry/useExtensionRegistry";
import { useModal } from "@/shared/modal";
import { useNotifications } from "@/shared/notification";
import { useSavedPaymentMethods } from "@/shared/payment/composables/useSavedPaymentMethods";
import { AUTHORIZE_NET_PAYMENT_METHOD_CODE } from "@/shared/payment/constants";
import type { GetCardPaymentMethodsQuery } from "@/core/api/graphql/types";
import type { ComponentPublicInstance } from "vue";
import AddCardAuthorizeNet from "@/shared/payment/components/add-card-authorize-net.vue";
import SavedCard from "@/shared/payment/components/saved-card.vue";

/** The page shows its own load errors (with a retry), so the loads ask for no global toast. */
const OWN_LOAD_ERROR = { suppressErrorNotifications: true };

const { t } = useI18n();
const notifications = useNotifications();
const { methods, loading, loaded, failed, fetch, remove: removeMethod, setDefault } = useSavedPaymentMethods();
const { canRender } = useExtensionRegistry();
const { openModal } = useModal();

usePageHead({ title: computed(() => t("shared.payment.saved_cards.page_title")) });

const heading = useTemplateRef<ComponentPublicInstance>("headingRef");
const cards = useTemplateRef<InstanceType<typeof SavedCard>[]>("cardRefs");
const busy = ref<string>();
const setAsDefault = ref(false);
const cardMethods = ref<GetCardPaymentMethodsQuery["cardPaymentMethods"]>([]);
const providerCode = ref<string>();
const cardMethodsFailed = ref(false);

/** Payment methods this page has a card form for: Authorize.Net built in, others through the addCardForm extension point. */
const formMethods = computed(() =>
  cardMethods.value.filter(
    (x) =>
      x.paymentMethodCode === AUTHORIZE_NET_PAYMENT_METHOD_CODE ||
      canRender("addCardForm", x.paymentMethodCode, x.paymentMethodCode),
  ),
);
const provider = computed(() => formMethods.value.find((x) => x.paymentMethodCode === providerCode.value));

// A plugin's card form can register after the methods have loaded.
watch(formMethods, (forms) => {
  if (!forms.some((x) => x.paymentMethodCode === providerCode.value)) {
    providerCode.value = forms[0]?.paymentMethodCode;
  }
});

function providerName(paymentMethodCode: string): string | undefined {
  return cardMethods.value.length > 1
    ? (cardMethods.value.find((x) => x.paymentMethodCode === paymentMethodCode)?.name ?? undefined)
    : undefined;
}

function loadCards(): Promise<void> {
  return fetch(OWN_LOAD_ERROR);
}

async function loadCardMethods() {
  cardMethodsFailed.value = false;
  try {
    cardMethods.value = await getCardPaymentMethods(OWN_LOAD_ERROR);
  } catch (e) {
    Logger.error("payment-methods.loadCardMethods", e);
    cardMethodsFailed.value = true;
  }
}

/** Focuses the card, so a keyboard user goes on from the place of the action; the heading when there is no such card. */
function focusCard(id: string | undefined) {
  const target = cards.value?.find((x) => x.$props.method.id === id) ?? heading.value;
  (target?.$el as HTMLElement | undefined)?.focus();
}

function isFocusLost(): boolean {
  return !document.activeElement || document.activeElement === document.body;
}

async function onAdded() {
  setAsDefault.value = false;
  notifications.success({
    duration: DEFAULT_NOTIFICATION_DURATION,
    single: true,
    text: t("shared.payment.saved_cards.added"),
  });

  const knownIds = new Set(methods.value.map((x) => x.id));
  await loadCards();
  await nextTick();

  // The form starts over after a card is added, which removes the field the customer pressed Enter in.
  if (isFocusLost()) {
    focusCard(methods.value.find((x) => !knownIds.has(x.id))?.id);
  }
}

async function makeDefault(id: string) {
  busy.value = `default-${id}`;
  try {
    await setDefault(id, OWN_LOAD_ERROR);
  } catch (e) {
    Logger.error("payment-methods.makeDefault", e);
    notifications.error({
      duration: DEFAULT_NOTIFICATION_DURATION,
      single: true,
      text: t("shared.payment.saved_cards.error"),
    });
  } finally {
    busy.value = undefined;
  }

  // The default card has no "Make default" button, so the pressed one is gone.
  await nextTick();
  if (isFocusLost()) {
    focusCard(id);
  }
}

function openRemoveModal(id: string) {
  const closeRemoveModal = openModal({
    component: "VcConfirmationModal",
    props: {
      variant: "danger",
      icon: "trash",
      loading: computed(() => busy.value === "remove"),
      title: t("shared.payment.saved_cards.remove_title"),
      text: t("shared.payment.saved_cards.remove_text"),

      async onConfirm() {
        const index = methods.value.findIndex((x) => x.id === id);
        const removed = await remove(id);
        closeRemoveModal();

        // The dialog returns focus to the button that opened it, which is gone with its card.
        if (removed) {
          await nextTick();
          focusCard((methods.value[index] ?? methods.value[index - 1])?.id);
        }
      },
    },
  });
}

async function remove(id: string): Promise<boolean> {
  busy.value = "remove";
  try {
    await removeMethod(id, OWN_LOAD_ERROR);
    notifications.success({
      duration: DEFAULT_NOTIFICATION_DURATION,
      single: true,
      text: t("shared.payment.saved_cards.removed"),
    });
    return true;
  } catch (e) {
    Logger.error("payment-methods.remove", e);
    notifications.error({
      duration: DEFAULT_NOTIFICATION_DURATION,
      single: true,
      text: t("shared.payment.saved_cards.error"),
    });
    return false;
  } finally {
    busy.value = undefined;
  }
}

onMounted(() => Promise.all([loadCards(), loadCardMethods()]));
</script>

<style lang="scss">
.payment-methods {
  @apply flex flex-col gap-5;

  &__subtitle {
    @apply mt-1 text-sm text-neutral-600;
  }

  &__list {
    @apply divide-y divide-neutral-100;
  }

  &__loader,
  &__error {
    @apply p-5;
  }

  &__providers {
    @apply mb-4 flex flex-wrap gap-x-6 gap-y-2;
  }

  &__set-default {
    @apply mt-4;
  }
}
</style>
