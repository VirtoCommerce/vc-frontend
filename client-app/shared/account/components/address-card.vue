<template>
  <VcItemCard class="address-card" :title="parts.title" :meta="meta">
    <template #actions>
      <slot name="actions" />
    </template>

    <template #description>
      <span v-for="line in parts.lines" :key="line" class="address-card__line">{{ line }}</span>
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
import { getAddressee, getAddressRecipient, splitAddress, toCSV } from "@/core/utilities";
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

const parts = computed(() => {
  const addressee = getAddressee(props.address);
  const { line1, line2, city, regionName, countryCode, postalCode } = props.address;

  if (!addressee) {
    return splitAddress(props.address, countryCode);
  }

  // A generated address name repeats these lines, but the title may be cut.
  return {
    title: addressee,
    lines: [toCSV([line1, line2]), toCSV([city, regionName, countryCode, postalCode])].filter(Boolean),
  };
});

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
