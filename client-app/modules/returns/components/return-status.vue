<template>
  <VcChip class="return-status" :color="statusColor(status)" variant="outline" size="sm" rounded :nowrap="false">
    {{ statusLabel(status, displayValue) }}
  </VcChip>
</template>

<script setup lang="ts">
import { useReturnStatusLabel } from "@/modules/returns/composables/useReturnStatusLabel";

interface IProps {
  status?: string;
  displayValue?: string;
}

defineProps<IProps>();

const { statusLabel, statusColor } = useReturnStatusLabel();
</script>
