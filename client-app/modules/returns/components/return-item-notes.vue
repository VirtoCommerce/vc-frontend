<template>
  <div class="return-item-notes">
    <div v-if="item.reasonComment">{{ item.reasonComment }}</div>

    <template v-if="item.rejectReason">
      <div class="return-item-notes__reject-label">{{ $t("return_details.reject_reason") }}</div>

      <div class="return-item-notes__reject-reason">{{ item.rejectReason }}</div>
    </template>

    <ul v-if="item.files.length" class="return-item-notes__files">
      <li v-for="file in item.files" :key="file.url">
        <VcFile :file="file" @download="$emit('download', file)" />
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
interface IProps {
  item: {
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
// The text size and colour come from the parent: the table cell and the card differ in both.
.return-item-notes {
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
