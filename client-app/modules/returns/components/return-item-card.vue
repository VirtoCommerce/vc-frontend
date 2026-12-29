<template>
  <VcItemCard
    class="return-item-card"
    :title="item.name"
    :description="toCSV([item.sku, item.measureUnit], ' · ')"
    :meta="meta"
  >
    <template #prepend>
      <OrderLinePhoto v-if="item.imageUrl" class="return-item-card__photo" :src="item.imageUrl" />
    </template>

    <template #default>
      <div v-if="item.reasonComment">{{ item.reasonComment }}</div>

      <template v-if="item.rejectReason">
        <div class="return-item-card__reject-label">{{ $t("return_details.reject_reason") }}</div>

        <div class="return-item-card__reject-reason">{{ item.rejectReason }}</div>
      </template>

      <ul v-if="item.files.length" class="return-item-card__files">
        <li v-for="file in item.files" :key="file.url">
          <VcFile :file="file" @download="$emit('download', file)" />
        </li>
      </ul>
    </template>

    <template #status>
      <VcChip v-if="decided" :color="statusColor(item.itemState)" variant="outline" size="sm" rounded :nowrap="false">
        {{ statusLabel(item.itemState) }}
      </VcChip>
    </template>
  </VcItemCard>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { toCSV } from "@/core/utilities";
import { useReturnStatusLabel } from "@/modules/returns/composables/useReturnStatusLabel";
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

const { t } = useI18n();
const { statusLabel, statusColor } = useReturnStatusLabel();

const meta = computed<VcItemCardMetaType[]>(() => [
  { icon: "package", text: t("return_details.requested_count", { count: props.item.quantity }) },
  {
    icon: "check",
    text: t("return_details.approved_count", { count: props.decided ? props.item.approvedQuantity : "—" }),
  },
]);
</script>

<style lang="scss">
.return-item-card {
  &__photo {
    @apply size-10;
  }

  &__reject-label {
    @apply mt-1;
  }

  &__reject-reason {
    @apply text-danger-700;
  }

  &__files {
    // `list-[""]` hides the markers like `none`, which would make WebKit drop the list role.
    @apply mt-2 flex list-[""] flex-col gap-1;
  }
}
</style>
