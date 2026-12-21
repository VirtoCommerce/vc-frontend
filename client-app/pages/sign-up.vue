<template>
  <VcEmptyPage class="sign-up" icon="outline-security-pc" image="reg.jpg" hide-mobile-side>
    <div class="sign-up__content">
      <VcTypography tag="h1" class="sign-up__title">
        {{ $t("pages.sign_up.header") }}
      </VcTypography>

      <form class="sign-up__form" @submit="onSubmit">
        <div class="sign-up__kinds">
          <VcRadioButton
            id="shipping"
            v-model="registrationKind"
            :value="RegistrationKind.personal"
            :label="$t('pages.sign_up.personal_registration_kind_label')"
            :disabled="loading"
            test-id-input="sign-up-personal-registration-radio-button"
          />

          <VcRadioButton
            id="pickup"
            v-model="registrationKind"
            :value="RegistrationKind.organization"
            :label="$t('pages.sign_up.organization_registration_kind_label')"
            :disabled="loading"
            test-id-input="sign-up-organization-registration-radio-button"
          />
        </div>

        <VcInput
          v-model="firstName"
          :label="$t('common.labels.first_name')"
          :placeholder="$t('common.placeholders.first_name')"
          :message="errors.firstName"
          :error="!!errors.firstName"
          :maxlength="64"
          :disabled="loading"
          class="sign-up__field"
          name="firstName"
          required
          autocomplete="given-name"
          test-id-input="sign-up-first-name-input"
        />

        <VcInput
          v-model="lastName"
          :label="$t('common.labels.last_name')"
          :placeholder="$t('common.placeholders.last_name')"
          :message="errors.lastName"
          :error="!!errors.lastName"
          :maxlength="64"
          :disabled="loading"
          class="sign-up__field"
          name="lastName"
          required
          autocomplete="family-name"
          test-id-input="sign-up-last-name-input"
        />

        <VcInput
          v-model="email"
          :label="$t('common.labels.email')"
          :placeholder="$t('common.placeholders.email')"
          :message="errors.email"
          :error="!!errors.email"
          :maxlength="64"
          :disabled="loading"
          class="sign-up__field"
          name="email"
          required
          autocomplete="email"
          test-id-input="sign-up-email-input"
          @input="emailValidationData.isChecked = false"
        />

        <VcInput
          v-if="registrationKind === RegistrationKind.organization"
          v-model="organizationName"
          :label="$t('common.labels.company_name')"
          :placeholder="$t('common.placeholders.company_name')"
          :message="errors.organizationName"
          :error="!!errors.organizationName"
          :maxlength="64"
          :disabled="loading"
          class="sign-up__field"
          required
          name="organizationName"
          autocomplete="off"
          test-id-input="sign-up-organization-name-input"
        />

        <div class="sign-up__passwords">
          <VcInput
            v-model="password"
            :label="$t('common.labels.password')"
            :placeholder="$t('common.placeholders.password')"
            :message="errors.password"
            :error="!!errors.password"
            :maxlength="64"
            :disabled="loading"
            class="sign-up__password"
            type="password"
            autocomplete="new-password"
            required
            test-id-input="sign-up-password-input"
          />

          <VcInput
            v-model="confirmPassword"
            :label="$t('common.labels.confirm_password')"
            :placeholder="$t('common.placeholders.confirm_password')"
            :message="errors.confirmPassword"
            :error="!!errors.confirmPassword"
            :maxlength="64"
            :disabled="loading"
            class="sign-up__password"
            type="password"
            autocomplete="off"
            required
            test-id-input="sign-up-confirm-password-input"
          />
        </div>

        <div class="sign-up__footer">
          <PasswordTips v-if="passwordRequirements" :requirements="passwordRequirements" />

          <VcAlert
            v-for="error in commonErrors"
            :key="error"
            :data-test-id="`sign-up-error-${error}-alert`"
            color="danger"
            size="sm"
            variant="solid-light"
            class="sign-up__error"
            icon
          >
            {{ error }}
          </VcAlert>

          <VcButton :loading="loading" type="submit" class="sign-up__submit" data-test-id="sign-up-submit-button">
            {{ $t("pages.sign_up.register_button") }}
          </VcButton>
        </div>
      </form>
    </div>
  </VcEmptyPage>
</template>

<script setup lang="ts">
import { toTypedSchema } from "@vee-validate/yup";
import { useDebounceFn } from "@vueuse/core";
import { useField, useForm } from "vee-validate";
import { reactive, ref, nextTick } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { object, ref as yupRef, string } from "yup";
import { checkEmailUniqueness } from "@/core/api/graphql/account";
import { CaptchaErrorCode, getCaptchaErrorCode } from "@/core/captcha";
import { usePageHead, useErrorsTranslator, useAnalytics } from "@/core/composables";
import { PasswordTips, RegistrationKind, usePasswordRequirements, useUser } from "@/shared/account";
import type { AccountCreationResultType, RegistrationErrorType } from "@/core/api/graphql/types";

const router = useRouter();

const ASYNC_VALIDATION_TIMEOUT_IN_MS = 500;

const { t } = useI18n();
const { registerUser, registerOrganization, loading } = useUser();
const { passwordRequirements } = usePasswordRequirements();
const { translate } = useErrorsTranslator<RegistrationErrorType>("identity_error");
const { analytics } = useAnalytics();

usePageHead({
  title: t("pages.sign_up.meta.title"),
});

const validationSchema = toTypedSchema(
  object({
    registrationKind: string().required(),
    organizationName: string()
      .trim()
      .when("registrationKind", {
        is: RegistrationKind.organization,
        then: (stringSchema) => stringSchema.required().max(64),
      }),
    email: string()
      .trim()
      .required()
      .email()
      .max(64)
      .test({
        message: t("common.messages.email_not_unique"),
        test: (value) =>
          new Promise((resolve) =>
            nextTick(() =>
              emailValidationData.isChecked
                ? resolve(emailValidationData.isUnique)
                : emailValidationDebounced(value, resolve),
            ),
          ),
      }),
    firstName: string().trim().required().max(64),
    lastName: string().trim().required().max(64),
    password: string().required(),
    confirmPassword: string()
      .required()
      .oneOf([yupRef("password")], t("common.messages.passwords_do_not_match")),
  }),
);

const { errors, handleSubmit, setFieldError } = useForm({
  validationSchema,
  initialValues: {
    registrationKind: RegistrationKind.personal,
    email: "",
    organizationName: "",
    password: "",
    confirmPassword: "",
    firstName: "",
    lastName: "",
  },
  validateOnMount: false,
});

const { value: registrationKind } = useField<RegistrationKind>("registrationKind");
const { value: firstName } = useField<string>("firstName");
const { value: lastName } = useField<string>("lastName");
const { value: email } = useField<string>("email");
const { value: organizationName } = useField<string>("organizationName");
const { value: password } = useField<string>("password");
const { value: confirmPassword } = useField<string>("confirmPassword");

const commonErrors = ref<string[]>([]);
const emailValidationData = reactive({
  isChecked: false,
  isUnique: false,
});

const emailValidationDebounced = useDebounceFn(async (value: string, resolve: (value: boolean) => void) => {
  emailValidationData.isUnique = await checkEmailUniqueness({ email: value });
  emailValidationData.isChecked = true;
  resolve(emailValidationData.isUnique);
}, ASYNC_VALIDATION_TIMEOUT_IN_MS);

const onSubmit = handleSubmit(async (data) => {
  let result: AccountCreationResultType;

  commonErrors.value = [];

  try {
    if (registrationKind.value === RegistrationKind.personal) {
      result = await registerUser({
        email: data.email.trim(),
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        userName: data.email.trim(),
        password: data.password,
      });
    } else {
      result = await registerOrganization({
        organizationName: data.organizationName?.trim(),
        email: data.email.trim(),
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        userName: data.email.trim(),
        password: data.password,
      });
    }
  } catch (error) {
    // The security check was closed, failed or is down: say so at the form, the user can submit again
    const captchaCode = getCaptchaErrorCode(error);
    if (captchaCode) {
      commonErrors.value = [
        t(
          captchaCode === CaptchaErrorCode.Unavailable
            ? "common.messages.captcha_unavailable"
            : "common.messages.captcha_failed",
        ),
      ];
      return;
    }

    throw error;
  }

  if (result.succeeded) {
    analytics("signUp", "form", {
      type: registrationKind.value,
      success: true,
    });
    void router.push({ name: "Welcome" });
  } else if (result.errors?.length) {
    analytics("signUp", "form", {
      type: registrationKind.value,
      success: false,
      errors: result.errors.map((error) => `${error.code}: ${error.description}`).join(", "),
    });

    result.errors.forEach((error) => {
      const errorDescription = translate(error);

      switch (error.code) {
        case "PasswordTooShort":
        case "PasswordRequiresLower":
        case "PasswordRequiresUpper":
        case "PasswordRequiresUniqueChars":
        case "PasswordRequiresDigit":
        case "PasswordRequiresNonAlphanumeric":
        case "RecentPasswordUsed":
        case "InvalidPasswordHasherCompatibilityMode":
        case "InvalidPasswordHasherIterationCount":
          setFieldError("password", errorDescription);
          break;

        case "DuplicateEmail":
        case "InvalidEmail":
          setFieldError("email", errorDescription);
          break;

        default:
          if (errorDescription) {
            commonErrors.value.push(errorDescription);
          }
      }
    });
  }
});
</script>

<style lang="scss">
.sign-up {
  &__content {
    @apply order-first w-full text-start;

    @media (width >= theme("screens.sm")) {
      @apply pe-12;
    }

    @media (width >= theme("screens.lg")) {
      @apply pe-24 ps-12;
    }
  }

  &__title {
    @apply mb-6;
  }

  &__form {
    @apply w-full;
  }

  &__kinds {
    @apply my-5 flex flex-col gap-y-5;

    @media (width >= theme("screens.md")) {
      @apply flex-row gap-x-7;
    }
  }

  &__field {
    @apply mb-4;
  }

  &__passwords {
    @media (width >= theme("screens.lg")) {
      @apply flex justify-between gap-x-6;
    }
  }

  &__password {
    @apply mb-4 w-full;

    @media (width >= theme("screens.lg")) {
      @apply w-1/2;
    }
  }

  &__footer {
    @apply mt-6;

    @media (width >= theme("screens.lg")) {
      @apply mt-4;
    }
  }

  &__error {
    @apply mt-3 text-xs;
  }

  &__submit {
    @apply mt-6 w-full;

    @media (width >= theme("screens.lg")) {
      @apply mt-3 w-48;
    }
  }
}
</style>
