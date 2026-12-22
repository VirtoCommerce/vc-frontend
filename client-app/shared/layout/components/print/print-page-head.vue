<template>
  <PrintDocumentHead class="print-page-head" :fields="fields" />
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { PrintDocumentHead } from "@/shared/common/components";
import { usePrintDate } from "@/shared/common/composables";

const { t, d } = useI18n();
const now = usePrintDate();

const fields = computed(() => [{ label: t("common.labels.created_date"), value: d(now.value) }]);
</script>
