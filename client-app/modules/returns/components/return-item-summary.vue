<template>
  <div class="return-item-summary">
    <div>{{ item.name }}</div>

    <div class="return-item-summary__sku">
      {{ [item.sku, item.measureUnit].filter(Boolean).join(" · ") }}
    </div>

    <ReturnItemNotes class="return-item-summary__notes" :item="item" @download="$emit('download', $event)" />
  </div>
</template>

<script setup lang="ts">
import ReturnItemNotes from "@/modules/returns/components/return-item-notes.vue";

interface IProps {
  item: {
    name?: string;
    sku?: string;
    measureUnit?: string;
    reasonComment?: string;
    rejectReason?: string;
    files: IAttachedFile[];
  };
}

interface IEmits {
  (event: "download", file: FileType): void;
}

defineEmits<IEmits>();

defineProps<IProps>();
</script>

<style lang="scss">
.return-item-summary {
  &__sku,
  &__notes {
    @apply text-sm text-neutral-600;
  }
}
</style>
