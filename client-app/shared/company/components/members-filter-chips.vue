<template>
  <div class="members-filter-chips">
    <template v-for="facet in appliedFacets">
      <template v-for="facetValue in facet.values">
        <VcChip
          v-if="facetValue.selected"
          :key="facet.paramName + facetValue.value"
          color="secondary"
          closable
          :close-button-aria-label="$t('pages.company.members.buttons.remove_filter', { value: facetValue.label })"
          @close="$emit('remove', facet, facetValue)"
        >
          {{ facetValue.label }}
        </VcChip>
      </template>
    </template>

    <VcChip color="secondary" variant="outline" clickable @click="$emit('reset')">
      <span>{{ $t("common.buttons.reset_filters") }}</span>

      <VcIcon name="reset" />
    </VcChip>
  </div>
</template>

<script setup lang="ts">
import type { FacetItemType, FacetValueItemType } from "@/core/types";

interface IEmits {
  (event: "remove", facet: FacetItemType, facetValue: FacetValueItemType): void;
  (event: "reset"): void;
}

interface IProps {
  appliedFacets: FacetItemType[];
}

defineEmits<IEmits>();

defineProps<IProps>();
</script>

<style lang="scss">
.members-filter-chips {
  @apply hidden;

  @media (width >= theme("screens.lg")) {
    @apply flex flex-wrap gap-x-3 gap-y-2;
  }
}
</style>
