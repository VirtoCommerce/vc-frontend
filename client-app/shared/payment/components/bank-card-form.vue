<template>
  <!-- Embedded in a parent's form, the fields render in a div: a form can't hold another form. Each field names its card
  detail (autocomplete cc-*), so the browser can fill in a saved card. -->
  <component :is="embedded ? 'div' : 'form'" class="bank-card-form">
    <VcInput
      v-model="cardNumber"
      :mask="cardMaskOptions"
      :label="labels.number"
      :message="formErrors.number || errors.number"
      :error="!!formErrors.number || !!errors.number"
      :readonly="readonly"
      :disabled="disabled"
      placeholder="1111 1111 1111 1111"
      name="cardNumber"
      :autocomplete="CARD_AUTOCOMPLETE.number"
      :aria="{ inputmode: 'numeric' }"
      minlength="12"
      maxlength="19"
      required
      test-id-input="card-number-input"
      @input="input"
    />

    <VcInput
      v-model.trim="cardholderName"
      :label="labels.cardholderName"
      :message="formErrors.cardholderName || errors.cardholderName"
      :error="!!formErrors.cardholderName || !!errors.cardholderName"
      :readonly="readonly"
      :disabled="disabled"
      name="cardholderName"
      :autocomplete="CARD_AUTOCOMPLETE.cardholderName"
      required
      test-id-input="card-holder-input"
      @input="input"
    />

    <div class="bank-card-form__row">
      <VcInput
        v-model="expirationDate"
        :mask="dateMaskOptions"
        :label="labels.expirationDate"
        :placeholder="$t('shared.payment.bank_card_form.expiration_date_placeholder')"
        :message="expirationDateErrors"
        :error="!!expirationDateErrors"
        :readonly="readonly"
        :disabled="disabled"
        name="expirationDate"
        :autocomplete="CARD_AUTOCOMPLETE.expirationDate"
        :aria="{ inputmode: 'numeric' }"
        minlength="7"
        maxlength="7"
        class="bank-card-form__short-field"
        required
        test-id-input="expiration-date-input"
        @input="input"
      />

      <VcInput
        v-model="securityCode"
        :mask="securityCodeMaskOptions"
        :label="labels.securityCode"
        :message="formErrors.securityCode || errors.securityCode"
        :error="!!formErrors.securityCode || !!errors.securityCode"
        :readonly="readonly"
        :disabled="disabled"
        type="password"
        :placeholder="securityCodePlaceholder"
        name="securityCode"
        :autocomplete="CARD_AUTOCOMPLETE.securityCode"
        :aria="{ inputmode: 'numeric' }"
        :minlength="securityCodeLength"
        :maxlength="securityCodeLength"
        class="bank-card-form__short-field"
        hide-password-switcher
        required
        test-id-input="security-code-input"
        @input="input"
        @keyup.enter="$emit('submit')"
      />
    </div>
  </component>
</template>

<script setup lang="ts">
import { toTypedSchema } from "@vee-validate/yup";
import { clone } from "lodash-es";
import { Mask } from "maska";
import { useForm } from "vee-validate";
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import * as yup from "yup";
import { isExpirationDateValid } from "@/core/utilities/date";
import { getCardSchemeFromNumber, getCvvLength } from "@/shared/payment/utils/cvv-validation";
import type { BankCardErrorsType, BankCardType } from "@/shared/payment";

const emit = defineEmits<IEmits>();
const props = withDefaults(defineProps<IProps>(), {
  errors: () => ({}),
});

interface IEmits {
  (event: "update:modelValue", bankCardData: Partial<BankCardType>): void;
  (event: "update:valid", value: boolean): void;
  (event: "submit"): void;
}

interface IProps {
  modelValue: BankCardType;
  valid?: boolean;
  readonly?: boolean;
  disabled?: boolean;
  errors?: BankCardErrorsType;
  /** The form sits inside a parent `<form>`, which submits it: the fields render in a `<div>` instead of a `<form>`. */
  embedded?: boolean;
}

const { t } = useI18n();

// Starts from the bound model, so a parent can prefill the card (re-mount the form to apply a later change).
// eslint-disable-next-line vue/no-setup-props-reactivity-loss -- a one-time snapshot of the initial values is intended
const initialModel = props.modelValue;
const initialValues: BankCardType = {
  number: initialModel?.number ?? "",
  cardholderName: initialModel?.cardholderName ?? "",
  month: initialModel?.month ?? "",
  year: initialModel?.year ?? "",
  securityCode: initialModel?.securityCode ?? "",
};

// The autofill field names of the card details (HTML autocomplete cc-*), passed to VcInput's own input.
const CARD_AUTOCOMPLETE = {
  number: "cc-number",
  cardholderName: "cc-name",
  expirationDate: "cc-exp",
  securityCode: "cc-csc",
} as const;

const cardMaskOptions = { mask: "#### #### #### #### ###" };
const dateMaskOptions = { mask: "## / ##" };

const cardMask = new Mask(cardMaskOptions);
const dateMask = new Mask(dateMaskOptions);

// American Express (IIN prefix 34/37) uses a 4-digit CVV; every other brand uses 3. Deriving the
// required length from the entered card number lets the CVV rule + mask + length + placeholder
// reflect the detected brand, so a malformed CVV is caught client-side (gating cart "Create order")
// instead of only later during Accept.js tokenization, after an unpaid order already exists.
// The brand detection + length decision are shared with the Skyflow form via shared/payment/utils.
const cvvLengthForNumber = (cardNumber?: string | null) => getCvvLength(getCardSchemeFromNumber(cardNumber));

const labels = computed(() => {
  return {
    number: t("shared.payment.bank_card_form.number_label"),
    cardholderName: t("shared.payment.bank_card_form.cardholder_name_label"),
    expirationDate: t("shared.payment.bank_card_form.expiration_date_label"),
    yearLabel: t("shared.payment.bank_card_form.year_label"),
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
    number: yup.string().required().min(12).max(19).label(labels.value.number),
    cardholderName: yup.string().required().max(64).label(labels.value.cardholderName),
    month: monthYupSchema,
    year: yup.string().when("month", ([month], schema) => {
      return monthYupSchema.isValidSync(month)
        ? schema
            .length(2)
            .test(
              "not-expired",
              t("shared.payment.bank_card_form.errors.expiration_date"),
              // Only flag a fully-entered year that resolves to a past date, so the form
              // becomes invalid immediately (gating cart "Create order") instead of failing
              // later during Accept.js tokenization after the order is already created.
              (year) => !year || year.length !== 2 || isExpirationDateValid(month, year),
            )
            .label(labels.value.yearLabel)
        : schema;
    }),
    securityCode: yup
      .string()
      .required()
      .when("number", ([cardNumber], schema) => schema.length(cvvLengthForNumber(cardNumber)))
      .label(labels.value.securityCode),
  }),
);

const {
  values,
  meta,
  errors: formErrors,
  defineField,
} = useForm({
  validationSchema,
  initialValues,
});

const [number] = defineField("number");
const [cardholderName] = defineField("cardholderName");
const [month] = defineField("month");
const [year] = defineField("year");
const [securityCode] = defineField("securityCode");

const securityCodeLength = computed(() => cvvLengthForNumber(number.value));
const securityCodeMaskOptions = computed(() => ({ mask: "#".repeat(securityCodeLength.value) }));
const securityCodePlaceholder = computed(() => "1".repeat(securityCodeLength.value));

const expirationDate = computed<string | undefined, string>({
  get: () => dateMask.masked((month.value || "") + (year.value || "")),
  set: (value) => {
    if (value) {
      const unmasked = dateMask.unmasked(value);
      // dateMask.unmasked("12 / 25") -> "1225".
      month.value = unmasked.slice(0, 2);
      year.value = unmasked.slice(2, 4);
    } else {
      month.value = "";
      year.value = "";
    }
  },
});

const expirationDateErrors = computed<string>(() =>
  [formErrors.value.month, formErrors.value.year, props.errors.month, props.errors.year].filter(Boolean).join(". "),
);

const cardNumber = computed<string | undefined, string>({
  get: () => cardMask.masked(number.value || ""),
  set: (val) => {
    number.value = cardMask.unmasked(val || "");
  },
});

function input() {
  emit("update:modelValue", clone(values));
}

watch(
  () => meta.value.valid,
  (value) => emit("update:valid", value),
  { immediate: true },
);
</script>

<style lang="scss">
.bank-card-form {
  @apply flex flex-col gap-y-3;

  &__row {
    @apply flex flex-col gap-x-6 gap-y-3;

    @media (width >= theme("screens.sm")) {
      @apply flex-row;
    }
  }

  &__short-field {
    @apply basis-1/4;
  }
}
</style>
