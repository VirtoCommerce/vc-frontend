<template>
  <VcItemCard class="return-item-card" :description="toCSV([item.sku, item.measureUnit], ' · ')" :meta="meta">
    <template #prepend>
      <OrderLinePhoto v-if="item.imageUrl" class="return-item-card__photo" :src="item.imageUrl" />
    </template>

    <template #title>
      <span class="return-item-card__title">{{ item.name }}</span>
    </template>

    <template v-if="item.reasonComment || item.rejectReason || item.files.length" #default>
      <ReturnItemNotes :item="item" @download="$emit('download', $event)" />
    </template>

    <template #status>
      <ReturnStatus v-if="decided" :status="item.itemState" />
    </template>
  </VcItemCard>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { toCSV } from "@/core/utilities";
import ReturnItemNotes from "@/modules/returns/components/return-item-notes.vue";
import ReturnStatus from "@/modules/returns/components/return-status.vue";
import OrderLinePhoto from "@/shared/account/components/orders/order-line-photo.vue";

interface IProps {
  item: {
    name?: string;
    sku?: string;
    measureUnit?: string;
    imageUrl?: string;
    quantity: number;
    approvedQuantity: number;
    itemState?: string;
    reasonComment?: string;
    rejectReason?: string;
    files: IAttachedFile[];
  };
  /** Whether the seller has approved or rejected the line. */
  decided?: boolean;
}

interface IEmits {
  (event: "download", file: FileType): void;
}

defineEmits<IEmits>();

const props = defineProps<IProps>();

const { t, n } = useI18n();

const meta = computed<VcItemCardMetaType[]>(() => [
  { icon: "package", text: t("return_details.requested_count", { count: n(props.item.quantity) }) },
  {
    icon: "check",
    text: props.decided ? t("return_details.approved_count", { count: n(props.item.approvedQuantity) }) : undefined,
  },
]);
</script>

<style lang="scss">
.return-item-card {
  &__photo {
    @apply size-10;
  }

  &__title {
    @apply font-bold;
  }
}
</style>
