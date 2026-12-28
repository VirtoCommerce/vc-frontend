<template>
  <div class="print-page-head">
    <PrintDocumentHead :fields="fields" />
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { PrintDocumentHead } from "@/shared/common/components";
import { usePrintDate } from "@/shared/common/composables";

const { t, d } = useI18n();
const now = usePrintDate();

const fields = computed(() => [{ label: t("common.labels.created_date"), value: d(now.value, "short") }]);
</script>

<style lang="scss">
.print-page-head {
  @apply hidden;

  @media print {
    @apply block;

    // A business document (`PRINT_DOCUMENT_ATTRIBUTE`) prints the seller in its own head.
    [data-print-document] & {
      @apply hidden;
    }
  }
}
</style>
