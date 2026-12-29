<template>
  <div class="add-card-authorize-net">
    <VcAlert v-if="initError" color="danger" size="sm" variant="soft" icon>{{ initError }}</VcAlert>

    <VcLoaderWithText v-else-if="!initialized" />

    <form v-else class="add-card-authorize-net__form" @submit.prevent="addCard">
      <BankCardForm
        :key="cardFormKey"
        v-model="card"
        v-model:valid="cardValid"
        :errors="cardErrors"
        :disabled="adding"
        class="add-card-authorize-net__card-form"
        embedded
      />

      <fieldset class="add-card-authorize-net__billing">
        <legend class="add-card-authorize-net__legend">
          {{ $t("shared.payment.saved_cards.billing_title") }}
          <span class="add-card-authorize-net__hint">{{ $t("shared.payment.saved_cards.billing_hint") }}</span>
        </legend>

        <VcInput
          v-model="billing.address"
          class="add-card-authorize-net__address"
          :label="$t('shared.payment.saved_cards.address')"
          :message="billingErrors.address"
          :error="!!billingErrors.address"
          required
          @blur="billingTouched.address = true"
          autocomplete="address-line1"
          :disabled="adding"
          test-id="authorize-net-billing-address"
        />

        <VcInput
          v-model="billing.city"
          :label="$t('shared.payment.saved_cards.city')"
          autocomplete="address-level2"
          :disabled="adding"
          test-id="authorize-net-billing-city"
        />

        <VcInput
          v-model="billing.state"
          :label="$t('shared.payment.saved_cards.state')"
          autocomplete="address-level1"
          :disabled="adding"
          test-id="authorize-net-billing-state"
        />

        <VcInput
          v-model="billing.zip"
          :label="$t('shared.payment.saved_cards.zip')"
          :message="billingErrors.zip"
          :error="!!billingErrors.zip"
          required
          @blur="billingTouched.zip = true"
          autocomplete="postal-code"
          :disabled="adding"
          test-id="authorize-net-billing-zip"
        />
      </fieldset>

      <slot />

      <VcAlert
        v-if="addError"
        color="danger"
        size="sm"
        variant="soft"
        icon
        class="add-card-authorize-net__error"
        role="alert"
        >{{ addError }}</VcAlert
      >

      <VcButton
        class="add-card-authorize-net__submit"
        type="submit"
        :disabled="!canAdd"
        :loading="adding"
        data-test-id="saved-card-add"
      >
        {{ $t("shared.payment.saved_cards.add") }}
      </VcButton>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { addSavedPaymentMethod } from "@/core/api/graphql";
import { AddressType } from "@/core/enums";
import { globals } from "@/core/globals";
import { Logger } from "@/core/utilities";
import { useCustomerAddresses } from "@/shared/account/composables";
import { useAuthorizeNet } from "@/shared/payment/composables/useAuthorizeNet";
import { mapAcceptJsErrors } from "../utils/accept-js-errors";
import { addCardErrorMessage } from "../utils/saved-card-label";
import type { GetCardPaymentMethodsQuery } from "@/core/api/graphql/types";
import type { BankCardErrorsType, BankCardType } from "@/shared/payment";
import BankCardForm from "@/shared/payment/components/bank-card-form.vue";

interface IProps {
  method: GetCardPaymentMethodsQuery["cardPaymentMethods"][number];
  setDefault: boolean;
}

interface IEmits {
  (event: "added"): void;
}

const emit = defineEmits<IEmits>();
const props = defineProps<IProps>();

const { t } = useI18n();
// The customer's addresses, to prefill the card's billing address (see prefillBilling).
const { addresses } = useCustomerAddresses(20);

const initialized = ref(false);
const initError = ref<string>();
const adding = ref(false);
const addError = ref<string>();
const cardValid = ref(false);
const cardErrors = ref<BankCardErrorsType>({});
const cardFormKey = ref(0);
const card = ref<BankCardType>({ cardholderName: "", number: "", month: "", year: "", securityCode: "" });
const billing = reactive({ firstName: "", lastName: "", address: "", city: "", state: "", zip: "", country: "" });

function parameter(key: string): string {
  return props.method.publicParameters.find((x) => x.key === key)?.value ?? "";
}

const scriptURL = computed(() => parameter("acceptJsPath"));
const { loadAcceptJS, dispatchData } = useAuthorizeNet({ scriptURL, manualScriptLoading: true });

// The bank checks the street and ZIP code when the card is saved: an empty one is marked once the buyer leaves it.
const billingTouched = reactive({ address: false, zip: false });
const billingErrors = computed(() => ({
  address: billingTouched.address && !billing.address.trim() ? t("common.messages.required_field") : undefined,
  zip: billingTouched.zip && !billing.zip.trim() ? t("common.messages.required_field") : undefined,
}));

const canAdd = computed(() => cardValid.value && !!billing.address.trim() && !!billing.zip.trim() && !adding.value);

function tokenize(): Promise<Accept.OpaqueData | null> {
  const { month, year, number: cardNumber, securityCode: cardCode, cardholderName: fullName } = card.value;

  return new Promise((resolve, reject) => {
    try {
      dispatchData(
        {
          authData: { apiLoginID: parameter("apiLogin"), clientKey: parameter("clientKey") },
          cardData: { cardNumber, month, year, cardCode, fullName },
        },
        (response: Accept.Response) => {
          if (response.messages.resultCode === "Error") {
            // Field errors go on their fields; Accept.js's English text is logged, never shown.
            const { fieldErrors, otherErrors } = mapAcceptJsErrors(response.messages.message, t);
            cardErrors.value = fieldErrors;
            if (otherErrors.length) {
              addError.value = t("shared.payment.saved_cards.error");
            }
            response.messages.message.forEach(({ code, text }) =>
              Logger.error(`add-card-authorize-net.tokenize[${code}]`, text),
            );
            resolve(null);
          } else {
            resolve(response.opaqueData ?? null);
          }
        },
      );
    } catch (e) {
      reject(e instanceof Error ? e : new Error("Authorize.Net dispatchData failed"));
    }
  });
}

/**
 * Prefills the card's billing address from the customer's addresses: the default billing address, else any default
 * address, else the first one. Never overwrites an address the customer has typed.
 */
function prefillBilling() {
  const address =
    addresses.value.find(
      (x) => x.isDefault && [AddressType.Billing, AddressType.BillingAndShipping].includes(x.addressType ?? 0),
    ) ??
    addresses.value.find((x) => x.isDefault) ??
    addresses.value[0];

  if (!address || billing.address) {
    return;
  }

  billing.firstName = address.firstName ?? "";
  billing.lastName = address.lastName ?? "";
  billing.address = [address.line1, address.line2].filter(Boolean).join(" ");
  billing.city = address.city ?? "";
  billing.state = address.regionName ?? address.regionId ?? "";
  billing.zip = address.postalCode ?? "";
  billing.country = address.countryCode ?? "";
}

async function addCard() {
  if (!canAdd.value) {
    return;
  }

  adding.value = true;
  addError.value = undefined;

  try {
    const opaqueData = await tokenize();
    if (!opaqueData) {
      return;
    }

    const [firstName, ...lastName] = (card.value.cardholderName || `${billing.firstName} ${billing.lastName}`)
      .trim()
      .split(/\s+/);

    const result = await addSavedPaymentMethod({
      storeId: globals.storeId ?? "",
      paymentMethodCode: props.method.paymentMethodCode,
      setDefault: props.setDefault,
      parameters: [
        { key: "dataDescriptor", value: opaqueData.dataDescriptor },
        { key: "dataValue", value: opaqueData.dataValue },
        { key: "billingFirstName", value: firstName ?? "" },
        { key: "billingLastName", value: lastName.join(" ") },
        { key: "billingAddress", value: billing.address.trim() },
        { key: "billingCity", value: billing.city.trim() },
        { key: "billingState", value: billing.state.trim() },
        { key: "billingZip", value: billing.zip.trim() },
        { key: "billingCountry", value: billing.country },
      ],
    });

    // The bank can refuse the card, or ask to confirm it first: then no card is saved.
    if (!result?.isSuccess) {
      addError.value = addCardErrorMessage(result, t("shared.payment.saved_cards.error"), t);
      return;
    }

    card.value = { cardholderName: "", number: "", month: "", year: "", securityCode: "" };
    cardFormKey.value++;
    emit("added");
  } catch (e) {
    Logger.error("add-card-authorize-net.addCard", e);
    addError.value = t("shared.payment.saved_cards.error");
  } finally {
    adding.value = false;
  }
}

watch(card, () => (cardErrors.value = {}));
watch(addresses, prefillBilling, { immediate: true });

onMounted(async () => {
  if (!scriptURL.value || !parameter("apiLogin") || !parameter("clientKey")) {
    initError.value = t("shared.payment.saved_cards.form_unavailable");
    return;
  }

  try {
    await loadAcceptJS();
    initialized.value = true;
  } catch (e) {
    Logger.error("add-card-authorize-net.init", e);
    initError.value = t("shared.payment.saved_cards.form_unavailable");
  }
});
</script>

<style lang="scss">
.add-card-authorize-net {
  &__card-form {
    @media (width >= theme("screens.xl")) {
      @apply w-2/3;
    }
  }

  &__billing {
    @apply mt-5 grid gap-3;

    @media (width >= theme("screens.sm")) {
      @apply grid-cols-2;
    }

    @media (width >= theme("screens.xl")) {
      @apply w-2/3;
    }
  }

  &__legend {
    @apply mb-2 flex flex-col text-sm font-bold text-neutral-900;
  }

  &__hint {
    @apply text-xs font-normal text-neutral-600;
  }

  &__address {
    @media (width >= theme("screens.sm")) {
      @apply col-span-2;
    }
  }

  &__error {
    @apply mt-3;
  }

  &__submit {
    @apply mt-4;
  }
}
</style>
