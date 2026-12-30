<template>
  <VcItemCard class="company-address-card" :title="parts.title" :meta="meta">
    <template #actions>
      <slot name="actions" />
    </template>

    <template #description>
      <span v-for="line in parts.lines" :key="line" class="company-address-card__line">{{ line }}</span>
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
import { splitAddress } from "@/core/utilities";
import type { MemberAddressType } from "@/core/api/graphql/types";

interface IProps {
  address: MemberAddressType;
}

const props = defineProps<IProps>();

defineSlots<{
  /** The address menu. */
  actions?: () => unknown;
}>();

const { t } = useI18n();

const parts = computed(() => splitAddress(props.address, props.address.countryName));

const meta = computed<VcItemCardMetaType[]>(() => [
  {
    icon: "tag",
    hiddenLabel: t("pages.company.info.labels.description"),
    text: props.address.description,
  },
  { icon: "phone", hiddenLabel: t("common.labels.phone"), text: props.address.phone },
]);
</script>

<style lang="scss">
.company-address-card {
  &__line {
    @apply block;
  }
}
</style>
