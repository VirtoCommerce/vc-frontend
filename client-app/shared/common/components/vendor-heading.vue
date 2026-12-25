<template>
  <div class="vendor-heading">
    <VendorName :id="headingId" :name="vendor?.name" class="vendor-heading__name" />

    <VcRating
      v-if="$cfg.vendor_rating_enabled && vendor?.rating"
      :review-count="vendor.rating.reviewCount"
      :value="vendor.rating.value"
      size="xs"
    />
  </div>
</template>

<script setup lang="ts">
import VendorName from "./vendor-name.vue";
import type { CommonVendor } from "@/core/api/graphql/types";

interface IProps {
  vendor?: CommonVendor;
  headingId?: string;
}

defineProps<IProps>();
</script>

<style lang="scss">
.vendor-heading {
  @apply flex max-w-full gap-2;

  @media (width < theme("screens.xs")) {
    @apply flex-col;
  }

  &__name {
    @apply min-w-0;
  }
}
</style>
