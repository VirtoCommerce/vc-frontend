<template>
  <div class="profile">
    <VcTypography tag="h1">
      {{ $t("pages.account.profile.title") }}
    </VcTypography>

    <VcWidget size="lg">
      <form class="profile__form" @submit.prevent="onSubmit">
        <VcInput
          v-model="firstName"
          :label="$t('common.labels.first_name')"
          :placeholder="$t('common.placeholders.first_name')"
          :disabled="isSubmitting"
          :maxlength="MAX_NAME_LENGTH"
          :message="errors.firstName"
          :error="!!errors.firstName"
          name="firstName"
          class="profile__field"
          required
        />

        <VcInput
          v-model="lastName"
          :label="$t('common.labels.last_name')"
          :placeholder="$t('common.placeholders.first_name')"
          :disabled="isSubmitting"
          :maxlength="MAX_NAME_LENGTH"
          :message="errors.lastName"
          :error="!!errors.lastName"
          name="lastName"
          class="profile__field"
          required
        />

        <VcInput
          :model-value="user.email"
          :label="$t('common.labels.email')"
          :placeholder="$t('common.placeholders.first_name')"
          name="email"
          autocomplete="off"
          class="profile__field"
          disabled
        />

        <div class="profile__preferences">
          <div class="profile__preference">
            <VcSelect
              v-model="defaultLanguage"
              :items="themeContext.availableLanguages"
              :label="$t('common.labels.default_language')"
              text-field="nativeName"
              value-field="cultureName"
            />
          </div>

          <div class="profile__preference">
            <VcSelect
              v-model="currencyCode"
              :items="themeContext.availableCurrencies"
              :label="$t('common.labels.default_currency')"
              text-field="code"
              value-field="code"
            />
          </div>
        </div>

        <!-- Form actions -->
        <div class="profile__actions">
          <VcButton
            :disabled="!meta.dirty || !meta.valid || meta.pending"
            :loading="isSubmitting"
            type="submit"
            class="profile__submit"
          >
            {{ $t("common.buttons.update") }}
          </VcButton>
        </div>
      </form>
    </VcWidget>
  </div>
</template>

<script setup lang="ts">
import { toTypedSchema } from "@vee-validate/yup";
import { useMutation } from "@vue/apollo-composable";
import { useField, useForm } from "vee-validate";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import * as yup from "yup";
import { SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT } from "@/core/api/graphql/consts";
import { ChangeCartCurrencyDocument } from "@/core/api/graphql/types";
import { useCurrency, usePageHead, useThemeContext } from "@/core/composables";
import { useLanguages } from "@/core/composables/useLanguages";
import { globals } from "@/core/globals";
import { ProfileUpdateSuccessModal, useUser } from "@/shared/account";
import { dataChangedEvent, useBroadcast } from "@/shared/broadcast";
import { useFieldErrors } from "@/shared/common";
import { useModal } from "@/shared/modal";
const MAX_NAME_LENGTH = 64;
const NAME_FIELD_NAMES = ["firstName", "lastName"];

const { t } = useI18n();
const { user, updateUser } = useUser();
const { themeContext } = useThemeContext();
const { openModal } = useModal();
const { currentLanguage, removeLocaleFromUrl, unpinLocale } = useLanguages();
const { currentCurrency, supportedCurrencies, saveCurrencyCode } = useCurrency();
const { mutate: changeCartCurrency } = useMutation(ChangeCartCurrencyDocument);
const broadcast = useBroadcast();
const { showSaveErrors } = useFieldErrors();
const { storeId, cultureName } = globals;

usePageHead({
  title: computed(() => t("pages.account.profile.meta.title")),
});

function initialValues() {
  return {
    firstName: user.value.contact?.firstName ?? "",
    lastName: user.value.contact?.lastName ?? "",
    defaultLanguage: user.value?.contact?.defaultLanguage ?? themeContext.value?.defaultLanguage?.cultureName,
    currencyCode: user.value?.contact?.currencyCode ?? themeContext.value?.defaultCurrency?.code,
  };
}

const { defineField, errors, isSubmitting, meta, handleSubmit, resetForm, setErrors } = useForm({
  initialValues: initialValues(),
});

// Rules per field, not a form schema: a schema re-validates every field on any edit, which would drop the server's
// messages on the other fields
const nameRules = toTypedSchema(yup.string().trim().required().max(MAX_NAME_LENGTH));
const { value: firstName } = useField("firstName", nameRules);
const { value: lastName } = useField("lastName", nameRules);
const [defaultLanguage] = defineField("defaultLanguage");
const [currencyCode] = defineField("currencyCode");

function applyLanguage(): void {
  unpinLocale();
  removeLocaleFromUrl();
}

async function applyCurrency(): Promise<void> {
  if (user.value?.contact?.currencyCode) {
    await changeCartCurrency({
      command: {
        storeId,
        userId: user.value.id,
        newCurrencyCode: user.value.contact.currencyCode,
        cultureName,
        currencyCode: globals.currencyCode,
      },
    });

    const contactCurrency = supportedCurrencies.value.find((item) => item.code === user.value.contact!.currencyCode);

    if (contactCurrency) {
      saveCurrencyCode(contactCurrency.code, false);
    }
  }
}

const onSubmit = handleSubmit(async (data) => {
  try {
    await updateUser(data, SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT);
  } catch (e) {
    setErrors(showSaveErrors(e, NAME_FIELD_NAMES));
    return;
  }

  resetForm({ values: initialValues() });
  openModal({
    component: ProfileUpdateSuccessModal,
    props: {
      async onClose() {
        if (currentLanguage.value.cultureName !== data.defaultLanguage) {
          applyLanguage();
        }

        if (currentCurrency.value.code !== data.currencyCode) {
          await applyCurrency();
        }

        void broadcast.emit(dataChangedEvent);

        location.reload();
      },
    },
  });
});
</script>

<style lang="scss">
.profile {
  &__form {
    @apply flex flex-col;

    @media (width >= theme("screens.lg")) {
      @apply w-1/2;
    }
  }

  &__field {
    @apply mb-5;
  }

  &__preferences {
    @apply flex gap-4;
  }

  &__preference {
    @apply grow;
  }

  &__actions {
    @apply mt-5 w-1/2 self-center;

    @media (width >= theme("screens.lg")) {
      @apply self-auto;
    }
  }

  &__submit {
    @apply w-full;

    @media (width >= theme("screens.lg")) {
      @apply w-48;
    }
  }
}
</style>
