<template>
  <VcItemCard class="company-address-card" :title="title" :description="locality" :meta="meta">
    <template #actions>
      <slot name="actions" :title="title" />
    </template>

    <template #status>
      <VcChip v-if="address.isDefault" color="info" variant="outline" size="sm" icon="apply" rounded>
        {{ $t("pages.company.info.labels.default") }}
      </VcChip>

      <VcChip v-if="address.isFavorite" variant="outline" size="sm" icon="whishlist" rounded>
        {{ $t("pages.company.info.labels.favorite") }}
      </VcChip>
    </template>
  </VcItemCard>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { toCSV } from "@/core/utilities";
import type { MemberAddressType } from "@/core/api/graphql/types";

interface IProps {
  address: MemberAddressType;
}

const props = defineProps<IProps>();

defineSlots<{
  /** The address menu. `title` is the card's title. */
  actions?: (scope: { title: string }) => unknown;
}>();

const { t } = useI18n();

const title = computed(() => toCSV([props.address.line1, props.address.line2]));
const locality = computed(() =>
  toCSV([props.address.city, props.address.regionName, props.address.countryName, props.address.postalCode]),
);

const meta = computed<VcItemCardMetaType[]>(() => [
  {
    icon: "tag",
    hiddenLabel: t("pages.company.info.labels.description"),
    text: props.address.description,
  },
  { icon: "phone", hiddenLabel: t("common.labels.phone"), text: props.address.phone },
]);
</script>
