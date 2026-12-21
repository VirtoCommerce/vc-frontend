<template>
  <VcBadge class="order-price-change-badge" :color="badge.color" variant="soft" size="sm" rounded>
    <VcIcon :name="badge.icon" />

    {{ $t(badge.label) }}
  </VcBadge>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { ReorderPriceChangeType } from "@/core/utilities";

interface IProps {
  change: ReorderPriceChangeType;
}

const props = defineProps<IProps>();

const BADGES: Record<ReorderPriceChangeType, { color: "warning" | "success"; icon: string; label: string }> = {
  up: { color: "warning", icon: "arrow-up", label: "pages.account.orders.reorder.price_up" },
  down: { color: "success", icon: "arrow-down", label: "pages.account.orders.reorder.price_down" },
};

const badge = computed(() => BADGES[props.change]);
</script>
