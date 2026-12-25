<template>
  <div class="payment-processing-datatrans-secure-fields">
    <div v-if="!hideForm" class="form-group">
      <BankCardSection>
        <HostedCardField
          id="cardNumberPlaceholder"
          :label="labels.number"
          provider="datatrans"
          :invalid="!validationResult?.fields?.cardNumber?.valid"
          :error-message="$t('shared.payment.bank_card_form.errors.card_number')"
        />

        <VcInput
          v-model.trim="cardholderName"
          :label="labels.cardholderName"
          :message="formErrors.cardholderName"
          :error="!!formErrors.cardholderName"
          :disabled="disabled"
          required
          class="payment-processing-datatrans-secure-fields__cardholder"
          test-id-input="card-holder-input"
        />

        <div class="payment-processing-datatrans-secure-fields__row">
          <VcInput
            v-model="expirationDate"
            :mask="dateMaskOptions"
            :label="labels.expirationDate"
            :placeholder="labels.datePlaceholder"
            :message="expirationDateErrors"
            :error="!!expirationDateErrors"
            :disabled="disabled"
            name="expirationDate"
            autocomplete="off"
            minlength="7"
            maxlength="7"
            class="payment-processing-datatrans-secure-fields__short-field"
            required
            test-id-input="expiration-date-input"
          />

          <HostedCardField
            id="cvvPlaceholder"
            :label="labels.securityCode"
            provider="datatrans"
            :invalid="!validationResult?.fields?.cvv?.valid"
            :error-message="$t('shared.payment.bank_card_form.errors.security_code')"
            class="payment-processing-datatrans-secure-fields__short-field"
          />
        </div>
      </BankCardSection>
    </div>

    <PaymentActions
      :disabled="!isValidBankCard"
      :loading="loading"
      class="payment-processing-datatrans-secure-fields__actions"
      @pay="sendPaymentData"
    />
  </div>
</template>

<script setup lang="ts">
import { toTypedSchema } from "@vee-validate/yup";
import { useScriptTag } from "@vueuse/core";
import { Mask } from "maska";
import { useForm } from "vee-validate";
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import * as yup from "yup";
import { initializePayment, authorizePayment } from "@/core/api/graphql";
import { useAnalytics } from "@/core/composables";
import { Logger } from "@/core/utilities";
import { isExpirationDateValid } from "@/core/utilities/date";
import { useNotifications } from "@/shared/notification";
import { readCssVar } from "@/ui-kit/utilities";
import BankCardSection from "./bank-card-section.vue";
import HostedCardField from "./hosted-card-field.vue";
import PaymentActions from "./payment-actions.vue";
import type { CustomerOrderType, KeyValueType } from "@/core/api/graphql/types";
import type { Ref } from "vue";

const emit = defineEmits<IEmits>();

const props = defineProps<IProps>();

const SECURE_3D_SUCCESS_STATUS = "Y";

declare class SecureFields {
  constructor();

  init(
    transactionId: string,
    options: {
      cardNumber: string;
      cvv: {
        placeholderElementId: string;
        inputType: string;
      };
    },
    config?: { styles?: Record<string, Record<string, string>> },
  ): void;

  submit(params: { expm: string; expy: string }): void;
  on(event: "ready", callback: () => void): void;
  on(event: "success", callback: (arg: ISecureFieldsInitResult) => Promise<void>): void;
  on(event: "error", callback: (arg: IFieldError) => Promise<void>): void;
  on(event: "validate" | "change", callback: (arg: IValidateEvent & IValidateEventArg) => void): void;
  setPlaceholder(field: "cardNumber" | "cvv", placeholder: string): void;
}

interface IValidateEventArg {
  event: {
    field: "cardNumber" | "cvv";
    type: string;
  };
}

interface IFieldError {
  error: string;
}

interface IValidateEvent {
  fields: {
    cardNumber: {
      valid: boolean;
    };
    cvv: {
      valid: boolean;
    };
  };
  hasErrors: boolean;
}

interface ISecureFieldsInitResult {
  redirect: string;
  transactionId: string;
}

let secureFields: SecureFields;

interface IEmits {
  (event: "success"): void;
  (event: "fail", message?: string | null): void;
}

interface IProps {
  order: CustomerOrderType;
  disabled?: boolean;
}

const { t } = useI18n();
const { analytics } = useAnalytics();
const notifications = useNotifications();

// CSS custom properties are read once — Datatrans iframes do not support dynamic style updates
const backgroundColor = readCssVar("--color-additional-50") || "#ffffff";
const textColor = readCssVar("--body-text-color") || "#1f2937";
const placeholderColor = readCssVar("--color-neutral-400") || "#a3a3a3";

const secureFieldsStyles: Record<string, Record<string, string>> = {
  "*": {
    backgroundColor,
    color: textColor,
    fontSize: "1rem",
  },
  "*::placeholder": {
    color: placeholderColor,
  },
  "*:focus": {
    outline: "none",
  },
};

const loading = ref(false);
const dateMaskOptions = { mask: "## / ##" };
const dateMask = new Mask(dateMaskOptions);

const labels = computed(() => {
  return {
    number: t("shared.payment.bank_card_form.number_label"),
    cardholderName: t("shared.payment.bank_card_form.cardholder_name_label"),
    expirationDate: t("shared.payment.bank_card_form.expiration_date_label"),
    yearLabel: t("shared.payment.bank_card_form.year_label"),
    datePlaceholder: t("shared.payment.bank_card_form.expiration_date_placeholder"),
    monthLabel: t("shared.payment.bank_card_form.month_label"),
    securityCode: t("shared.payment.bank_card_form.security_code_label"),
  };
});

const monthYupSchema = yup
  .string()
  .required()
  .length(2)
  .matches(/^(0?[1-9]|1[0-2])$/, t("shared.payment.bank_card_form.errors.month"))
  .label(labels.value.monthLabel);

const validationSchema = toTypedSchema(
  yup.object({
    cardholderName: yup
      .string()
      .required(t("shared.payment.bank_card_form.errors.cardholder_name"))
      .max(64)
      .label(labels.value.cardholderName),
    month: monthYupSchema,
    year: yup.string().when("month", ([month], schema) => {
      return monthYupSchema.isValidSync(month)
        ? schema
            .length(2)
            .matches(/^\d\d$/, t("shared.payment.bank_card_form.errors.year"))
            .label(labels.value.yearLabel)
        : schema;
    }),
    fulldate: yup.string().test("exp-date", t("shared.payment.bank_card_form.errors.expiration_date"), function () {
      const { month, year } = this.parent as { month?: string; year?: string };
      if (month && year) {
        return isExpirationDateValid(month, year);
      }
      return true;
    }),
  }),
);

const initialValues = {
  cardholderName: "",
  month: "",
  year: "",
};

const {
  values: formValues,
  errors: formErrors,
  defineField,
} = useForm({
  validationSchema,
  initialValues,
});

const isValidBankCard = computed(() => {
  const noSecureFieldsErrors = !validationResult.value.hasErrors; // Cart number and CVV errors
  const noExpirationErrors = expirationDateErrors.value === "" && expirationDate.value.trim() !== "";
  const noNameErrors = !formErrors.value.cardholderName && !!cardholderName.value?.trim();
  return !loading.value && noSecureFieldsErrors && noExpirationErrors && noNameErrors;
});

const [cardholderName] = defineField("cardholderName");
const [month] = defineField("month");
const [year] = defineField("year");

const expirationDate = computed({
  get: () => dateMask.masked((month.value || "") + (year.value || "")),
  set: (value) => {
    if (value) {
      const unmasked = dateMask.unmasked(value);
      month.value = unmasked.slice(0, 2);
      year.value = unmasked.slice(2, 4);
    } else {
      month.value = "";
      year.value = "";
    }
  },
});

const validationResult = ref<IValidateEvent>({
  fields: {
    cardNumber: {
      valid: true,
    },
    cvv: {
      valid: true,
    },
  },
  hasErrors: true,
});
const hideForm = ref(true);

const expirationDateErrors = computed<string>(() =>
  [formErrors.value.month, formErrors.value.year, formErrors.value.fulldate].filter(Boolean).join(". "),
);

function sendPaymentData() {
  secureFields.submit({
    expm: formValues.month!,
    expy: formValues.year!,
  });
}

onMounted(async () => {
  await initPayment();
});

async function initPayment() {
  const params = new URLSearchParams(location.search);
  const uppTransactionId = params.get("uppTransactionId");
  const status3d = params.get("status_3d");
  if (uppTransactionId) {
    // return from 3-D Secure, need to finalize payment on the backend
    if (status3d !== SECURE_3D_SUCCESS_STATUS) {
      showError(t("shared.payment.bank_card_form.user_error_message"));
      emit("fail");
      return;
    }
    await finalizeOnBackend(uppTransactionId);
    return;
  }

  hideForm.value = false;
  loading.value = true;
  const { publicParameters } = await initializePayment({
    orderId: props.order.id,
    paymentId: props.order.inPayments[0].id,
  });

  const scriptUrl = getValue(publicParameters, "clientScript");
  const transactionId = getValue(publicParameters, "transactionId");

  if (!publicParameters || !scriptUrl || !transactionId) {
    showError(t("shared.payment.bank_card_form.user_error_message"));
    return;
  }

  await useDynamicScript(scriptUrl /*, clientLibraryIntegrity*/);
  initForm(transactionId);

  loading.value = false;
}

function validate(event: IValidateEvent & IValidateEventArg) {
  let result = { ...validationResult.value };
  if (event.event.field) {
    result.fields[event.event.field] = event.fields[event.event.field];
  } else {
    result = event;
  }
  result.hasErrors = event.hasErrors;
  validationResult.value = result;
}

function initForm(tx: string) {
  secureFields = new SecureFields();
  secureFields.init(
    tx,
    {
      cardNumber: "cardNumberPlaceholder",
      cvv: {
        placeholderElementId: "cvvPlaceholder",
        inputType: "password",
      },
    },
    { styles: secureFieldsStyles },
  );

  secureFields.on("ready", () => {
    secureFields.setPlaceholder("cardNumber", t("shared.payment.bank_card_form.number_label"));
    secureFields.setPlaceholder("cvv", t("shared.payment.bank_card_form.security_code_label"));
  });

  secureFields.on("validate", validate);
  secureFields.on("change", validate);

  secureFields.on("success", async (data: ISecureFieldsInitResult) => {
    const { transactionId, redirect } = data;

    if (redirect) {
      // 3-D Secure challenge: redirecting browser
      globalThis.location.href = redirect;
      return;
    }

    // without 3-D Secure, finalize payment right now on the backend
    await finalizeOnBackend(transactionId);
  });

  secureFields.on("error", async (data: IFieldError) => {
    Logger.error("Datatrans SecureFields error", data);
    emit("fail");
  });
}

async function finalizeOnBackend(transactionId: string) {
  loading.value = true;
  try {
    const { isSuccess } = await authorizePayment({
      orderId: props.order.id,
      paymentId: props.order.inPayments[0].id,
      parameters: [
        {
          key: "transactionId",
          value: transactionId,
        },
      ],
    });
    if (isSuccess) {
      analytics("purchase", props.order);
      emit("success");
    } else {
      emit("fail");
    }
  } catch (e) {
    Logger.error(sendPaymentData.name, e);
    emit("fail");
  } finally {
    loading.value = false;
  }
}

function getValue(publicParameters?: KeyValueType[], key?: string) {
  return publicParameters?.find((x) => x.key === key)?.value;
}

function showError(message: string) {
  notifications.error({
    text: message,
    duration: 10000,
    single: true,
  });
}

let scriptTag: Ref<HTMLScriptElement | null, HTMLScriptElement | null>;

async function useDynamicScript(url: string /*, integrity?: string*/): Promise<void> {
  const options: { attrs?: { integrity: string }; crossOrigin?: "anonymous" } = {};

  return new Promise((resolve: () => void) => {
    const { scriptTag: tag } = useScriptTag(url, resolve, options);
    scriptTag = tag;
  });
}

function removeScript() {
  if (scriptTag?.value) {
    scriptTag.value.remove();
  }
}

onUnmounted(removeScript);
</script>

<style lang="scss">
.payment-processing-datatrans-secure-fields {
  &__cardholder {
    @apply mt-3;
  }

  &__row {
    @apply mt-3 flex flex-col gap-x-6 gap-y-3;

    @media (width >= theme("screens.sm")) {
      @apply flex-row;
    }
  }

  &__short-field {
    @apply min-w-32 basis-1/4;
  }

  &__actions {
    @apply mt-6;

    @media (width >= theme("screens.xl")) {
      @apply mt-8;
    }
  }
}
</style>
