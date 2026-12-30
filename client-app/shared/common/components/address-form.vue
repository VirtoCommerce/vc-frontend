<template>
  <form class="address-form" :class="{ 'address-form--with-personal-info': withPersonalInfo }" @submit.prevent="save">
    <slot name="prepend" v-bind="slotsData" />

    <div class="address-form__body">
      <div v-if="withPersonalInfo" class="address-form__personal">
        <VcInput
          v-model="firstName"
          :message="errors.firstName"
          :error="!!errors.firstName"
          :disabled="disabled"
          :label="$t('common.labels.first_name')"
          class="address-form__field"
          required
          test-id-input="first-name-input"
          :maxlength="64"
        />

        <VcInput
          v-model="lastName"
          :message="errors.lastName"
          :error="!!errors.lastName"
          :disabled="disabled"
          :label="$t('common.labels.last_name')"
          class="address-form__field"
          required
          test-id-input="last-name-input"
          :maxlength="64"
        />

        <VcInput
          v-model="email"
          :message="errors.email"
          :error="!!errors.email"
          :disabled="disabled"
          :required="requiredEmail"
          :label="$t('common.labels.email')"
          class="address-form__field"
          test-id-input="email-input"
          :maxlength="64"
        />

        <VcInput
          v-model="phone"
          :message="errors.phone"
          :error="!!errors.phone"
          :disabled="disabled"
          :required="requiredPhone"
          :label="$t('common.labels.phone')"
          class="address-form__field"
          test-id-input="phone-input"
          :maxlength="64"
        />
      </div>

      <!-- Divider -->
      <div v-if="withPersonalInfo" class="address-form__divider" />

      <div class="address-form__address">
        <VcInput
          v-if="withDescriptionField"
          v-model="description"
          :message="(errors as Record<string, string>).description"
          :error="!!(errors as Record<string, string>).description"
          :disabled="disabled"
          :label="$t('common.labels.description')"
          class="address-form__field"
          test-id-input="description-input"
          :maxlength="128"
        />

        <div class="address-form__location">
          <VcSelect
            v-model="country"
            text-field="name"
            :message="errors.countryCode"
            :error="!!errors.countryCode"
            :disabled="disabled"
            :items="countries"
            :label="$t('common.labels.country')"
            :placeholder="$t('common.placeholders.select_country')"
            class="address-form__field address-form__country"
            autocomplete
            required
            test-id-dropdown="country-select"
          />

          <VcInput
            v-model="postalCode"
            :message="errors.postalCode"
            :error="!!errors.postalCode"
            :disabled="disabled"
            :label="$t('common.labels.zip_or_postal_code')"
            class="address-form__field address-form__postal-code"
            required
            test-id-input="postal-code-input"
            :maxlength="32"
          />

          <VcSelect
            v-model="region"
            text-field="name"
            :items="regions"
            :message="errors.regionId"
            :error="!!errors.regionId"
            :required="!!regions.length"
            :disabled="disabled || !regions.length"
            :label="$t('common.labels.region')"
            :placeholder="$t('common.placeholders.select_region')"
            class="address-form__field address-form__region"
            autocomplete
            test-id-dropdown="region-select"
          />

          <VcInput
            v-model="city"
            :message="errors.city"
            :error="!!errors.city"
            :disabled="disabled"
            :label="$t('common.labels.city')"
            class="address-form__field address-form__city"
            test-id-input="city-input"
            :required="requiredCity"
            :maxlength="128"
          />
        </div>

        <VcInput
          v-model="line1"
          :message="errors.line1"
          :error="!!errors.line1"
          :disabled="disabled"
          :label="$t('common.labels.address_line1')"
          class="address-form__field"
          required
          test-id-input="line-1-input"
          :maxlength="2048"
        />

        <VcInput
          v-model="line2"
          :message="errors.line2"
          :error="!!errors.line2"
          :disabled="disabled"
          :label="$t('common.labels.address_line2')"
          class="address-form__field"
          test-id-input="line-2-input"
          :maxlength="2048"
        />
      </div>
    </div>

    <slot name="append" v-bind="slotsData" />
  </form>
</template>

<script setup lang="ts">
import { toTypedSchema } from "@vee-validate/yup";
import { useField, useForm } from "vee-validate";
import { computed, watch } from "vue";
import * as yup from "yup";
import { getAddressName, Logger } from "@/core/utilities";
import type { CountryRegionType, CountryType, MemberAddressType } from "@/core/api/graphql/types";

interface IEmits {
  (event: "update:modelValue", address: MemberAddressType): void;
  (event: "save", address: MemberAddressType): void;
}

interface IProps {
  modelValue?: MemberAddressType;
  disabled?: boolean;
  requiredEmail?: boolean;
  requiredPhone?: boolean;
  requiredCity?: boolean;
  withDescriptionField?: boolean;
  withPersonalInfo?: boolean;
  countries?: CountryType[];
  /** Messages by field name for inputs the server rejected on save; each one clears when its input is edited. */
  serverErrors?: Partial<Record<keyof MemberAddressType, string>>;
}

const emit = defineEmits<IEmits>();
const props = withDefaults(defineProps<IProps>(), {
  countries: () => [],
});

const initialValues: MemberAddressType = {
  isDefault: false,
  isFavorite: false,
  firstName: "",
  lastName: "",
  email: "",
  organization: "",
  postalCode: "",
  countryCode: "",
  countryName: "",
  regionId: "",
  regionName: "",
  city: "",
  line1: "",
  line2: "",
  phone: "",
  description: "",
};

const { values, meta, errors, handleSubmit, setErrors, validate, resetForm } = useForm<MemberAddressType>({
  initialValues,
});

const slotsData = computed(() => ({
  setErrors,
  validate,
  reset: resetForm,
  save,
  errors,
  values,
  dirty: meta.value.dirty,
  valid: meta.value.valid,
  pending: meta.value.pending,
  touched: meta.value.touched,
}));

const emailRules = computed(() => {
  let rules = yup.string().trim().max(64).email().nullable();
  if (props.withPersonalInfo && props.requiredEmail) {
    rules = rules.required();
  }
  return toTypedSchema(rules);
});

const phoneRules = computed(() => {
  let rules = yup.string().trim().max(64).nullable();
  if (props.withPersonalInfo && props.requiredPhone) {
    rules = rules.required();
  }
  return toTypedSchema(rules);
});

const cityRules = computed(() => {
  let rules = yup.string().trim().max(128).nullable();
  if (props.requiredCity) {
    rules = rules.required();
  }
  return toTypedSchema(rules);
});

const regionRules = computed(() => {
  // Do not use computed based on field value cause it may cause infinite loop
  const rules = yup.string().when("countryCode", {
    is: () => !!country.value?.regions.length,
    then: (schema) => schema.required(),
    otherwise: (schema) => schema.nullable(),
  });
  return toTypedSchema(rules);
});

const firstNameRules = computed(() => {
  let rules = yup.string().trim().max(64).nullable();
  if (props.withPersonalInfo) {
    rules = rules.required();
  }
  return toTypedSchema(rules);
});

const lastNameRules = computed(() => {
  let rules = yup.string().trim().max(64).nullable();
  if (props.withPersonalInfo) {
    rules = rules.required();
  }
  return toTypedSchema(rules);
});

const country = computed<CountryType | undefined>({
  get: () => props.countries.find((item) => countryCode.value === item.id),
  set: (value?: CountryType) => {
    countryCode.value = value?.id ?? "";
    countryName.value = value?.name ?? "";
    regionId.value = "";
    regionName.value = "";
  },
});

const regions = computed<CountryRegionType[]>(() => country.value?.regions ?? []);

const region = computed<CountryRegionType | undefined>({
  get: () => regions.value.find((item) => regionId.value === item.id),
  set: (value?: CountryRegionType) => {
    regionId.value = value?.id ?? "";
    regionName.value = value?.name ?? "";
  },
});

const { value: email } = useField("email", emailRules);
const { value: city } = useField("city", cityRules);
const { value: phone } = useField("phone", phoneRules);
const { value: firstName } = useField("firstName", firstNameRules);
const { value: lastName } = useField("lastName", lastNameRules);
const { value: postalCode } = useField("postalCode", toTypedSchema(yup.string().trim().max(32).required().nullable()));
const { value: countryCode } = useField("countryCode", toTypedSchema(yup.string().required().nullable()));
const { value: countryName } = useField("countryName", toTypedSchema(yup.string().max(128).nullable()));
const { value: regionName } = useField("regionName", toTypedSchema(yup.string().max(128).nullable()));
const { value: regionId } = useField("regionId", regionRules);
const { value: line1 } = useField("line1", toTypedSchema(yup.string().trim().max(2048).required().nullable()));
const { value: line2 } = useField("line2", toTypedSchema(yup.string().trim().max(2048).nullable()));
const { value: description } = useField("description", toTypedSchema(yup.string().trim().max(128).nullable()));

const save = handleSubmit((address) => {
  const newAddress: MemberAddressType = { ...address, name: getAddressName(address) };
  emit("update:modelValue", newAddress);
  emit("save", newAddress);
}, Logger.debug);

watch(
  () => props.modelValue,
  (modelValue) => {
    resetForm({ values: modelValue });
  },
  { deep: true, immediate: true },
);

watch(
  () => props.serverErrors,
  (serverErrors) => {
    if (serverErrors) {
      setErrors(serverErrors);
    }
  },
);
</script>

<style lang="scss">
.address-form {
  $with-personal-info: "";

  &--with-personal-info {
    $with-personal-info: &;
  }

  &__body {
    #{$with-personal-info} & {
      @media (width >= theme("screens.md")) {
        @apply flex flex-row;
      }
    }
  }

  &__personal {
    @media (width >= theme("screens.md")) {
      @apply w-1/2;
    }
  }

  &__divider {
    @apply -mx-6 mb-6 mt-8 border-t border-primary;

    @media (width >= theme("screens.md")) {
      @apply mx-9 my-0 border-s;
    }
  }

  &__address {
    #{$with-personal-info} & {
      @media (width >= theme("screens.md")) {
        @apply w-1/2;
      }
    }
  }

  &__field {
    @apply mb-4;
  }

  &__location {
    @apply flex flex-col;

    @media (width >= theme("screens.xl")) {
      @apply flex-row flex-wrap;
    }
  }

  &__country {
    @apply w-full;

    @media (width >= theme("screens.xl")) {
      @apply w-7/12;
    }
  }

  &__postal-code {
    @apply order-3;

    @media (width >= theme("screens.xl")) {
      @apply order-none ms-4 w-4/12 grow;
    }
  }

  &__region {
    @apply order-2;

    @media (width >= theme("screens.xl")) {
      @apply order-none w-5/12;
    }
  }

  &__city {
    @apply order-4;

    @media (width >= theme("screens.xl")) {
      @apply order-none ms-4 grow;
    }
  }
}
</style>
