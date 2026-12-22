<template>
  <!-- Mobile filters -->
  <div v-if="isMobile" class="mobile-orders-filter">
    <slot name="buyerNameFilterType" />

    <VcWidget :title="$t('shared.account.orders_filter.created_date_label')" size="sm">
      <div class="mobile-orders-filter__date-section">
        <slot name="dateFilterType" />
      </div>
    </VcWidget>
  </div>
</template>

<script setup lang="ts">
import { breakpointsTailwind } from "@vueuse/core";
import { useBreakpoints } from "@/ui-kit/composables";
const breakpoints = useBreakpoints(breakpointsTailwind);
const isMobile = breakpoints.smaller("lg");
</script>

<style lang="scss">
.mobile-orders-filter {
  @apply flex flex-col gap-4;

  @media (width >= theme("screens.lg")) {
    @apply gap-5;
  }

  &__date-section {
    @apply flex flex-col space-y-3;
  }
}
</style>
