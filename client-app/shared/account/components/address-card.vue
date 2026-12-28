<template>
  <VcItemCard class="address-card" :title="title" :meta="meta">
    <template #actions>
      <slot name="actions" />
    </template>

    <template #description>
      <span v-if="street" class="address-card__line">{{ street }}</span>

      <span v-if="locality" class="address-card__line">{{ locality }}</span>
    </template>

    <template #status>
      <VcChip v-if="address.isDefault" color="info" variant="outline" size="sm" icon="apply" rounded>
        {{ $t("pages.company.info.labels.default") }}
      </VcChip>
    </template>
  </VcItemCard>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { getAddressee, getAddressRecipient, toCSV } from "@/core/utilities";
import type { MemberAddressFieldsFragment } from "@/core/api/graphql/types";

interface IProps {
  address: MemberAddressFieldsFragment;
}

const props = defineProps<IProps>();

defineSlots<{
  /** The address menu. */
  actions?: () => unknown;
}>();

const { t } = useI18n();

const recipient = computed(() => getAddressRecipient(props.address));
const title = computed(() => getAddressee(props.address) || props.address.line1 || "");

const street = computed(() => {
  const { line1, line2 } = props.address;

  // A generated address name ends with the street.
  const isInTitle = line1 === title.value || title.value.endsWith(`, ${line1}`);

  return toCSV([isInTitle ? undefined : line1, line2]);
});
const locality = computed(() =>
  toCSV([props.address.city, props.address.regionName, props.address.countryCode, props.address.postalCode]),
);

const meta = computed<VcItemCardMetaType[]>(() => [
  {
    icon: "building-2",
    hiddenLabel: t("common.labels.company_name"),
    text: recipient.value ? props.address.organization : undefined,
  },
  { icon: "mail", hiddenLabel: t("common.labels.email"), text: props.address.email },
  { icon: "phone", hiddenLabel: t("common.labels.phone"), text: props.address.phone },
]);
</script>

<style lang="scss">
.address-card {
  &__line {
    @apply block;
  }
}
</style>
