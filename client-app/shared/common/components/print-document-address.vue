<template>
  <p class="print-document-address">
    <!-- Address lines are positional and may repeat, such as a name that equals the street line -->
    <span v-for="(line, index) in lines" :key="index" class="print-document-address__line">{{ line }}</span>

    <span v-for="(contact, index) in contacts" :key="index" class="print-document-address__contact">
      {{ contact }}
    </span>
  </p>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { AnyAddressType } from "@/core/types";

interface IProps {
  address: AnyAddressType;
}

const props = defineProps<IProps>();

// US business documents name the state by its code and leave out the country for a domestic address.
const DOMESTIC_COUNTRY_CODE = "USA";

const lines = computed(() => {
  const { organization, firstName, lastName, name, line1, line2, city, regionId, regionName, postalCode, countryCode } =
    props.address;
  const isDomestic = countryCode === DOMESTIC_COUNTRY_CODE;
  const region = isDomestic ? regionId || regionName : regionName;
  const regionLine = [region, postalCode].filter(Boolean).join(" ");

  return [
    organization,
    [firstName, lastName].filter(Boolean).join(" ") || (name === organization ? undefined : name),
    line1,
    line2,
    [city, regionLine].filter(Boolean).join(", "),
    isDomestic ? undefined : props.address.countryName,
  ].filter((line): line is string => !!line);
});

const contacts = computed(() =>
  [props.address.phone, props.address.email].filter((contact): contact is string => !!contact),
);
</script>

<style lang="scss">
.print-document-address {
  @apply flex min-w-0 flex-col;

  word-break: break-word;

  &__contact {
    @apply text-neutral-600;
  }
}
</style>
