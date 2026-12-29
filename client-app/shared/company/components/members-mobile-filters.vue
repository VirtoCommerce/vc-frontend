<template>
  <div class="members-mobile-filters">
    <VcButton
      :disabled="loading"
      icon
      variant="solid"
      :min-width="appliedCount ? '4.25rem' : undefined"
      @click="open = !open"
    >
      <VcIcon name="filter" />

      <template #append>
        <transition name="fade">
          <VcBadge
            v-if="appliedCount"
            :color="loading ? 'neutral' : 'primary'"
            variant="outline"
            class="members-mobile-filters__badge"
            rounded
          >
            {{ appliedCount }}
          </VcBadge>
        </transition>
      </template>
    </VcButton>

    <VcPopupSidebar :is-visible="open" @hide="$emit('hide')">
      <div class="members-mobile-filters__facets">
        <FacetItem
          v-for="(facet, index) in facets"
          :key="index"
          :model-value="facet"
          @update:model-value="updateFacet(index, $event)"
        />
      </div>

      <template #footer>
        <VcButton
          :disabled="!appliedCount && !dirty"
          class="members-mobile-filters__reset"
          variant="outline"
          color="secondary"
          size="sm"
          icon="reset"
          :title="$t('common.buttons.reset')"
          @click="handleReset"
        />

        <VcButton
          :disabled="!appliedCount && !dirty"
          variant="outline"
          size="sm"
          min-width="6.25rem"
          @click="$emit('hide')"
        >
          {{ $t("common.buttons.cancel") }}
        </VcButton>

        <VcButton :disabled="!dirty" size="sm" min-width="6.25rem" @click="handleApply">
          {{ $t("common.buttons.apply") }}
        </VcButton>
      </template>
    </VcPopupSidebar>
  </div>
</template>

<script setup lang="ts">
import { FacetItem } from "@/shared/common";
import type { FacetItemType } from "@/core/types";

interface IEmits {
  (event: "apply"): void;
  (event: "reset"): void;
  (event: "hide"): void;
}

interface IProps {
  appliedCount: number;
  dirty: boolean;
  loading: boolean;
}

const emit = defineEmits<IEmits>();

defineProps<IProps>();

const facets = defineModel<FacetItemType[]>("facets", { required: true });
const open = defineModel<boolean>("open", { default: false });

function updateFacet(index: number, facet: FacetItemType) {
  facets.value = facets.value.map((item, itemIndex) => (itemIndex === index ? facet : item));
}

function handleApply() {
  emit("apply");
  emit("hide");
}

function handleReset() {
  emit("reset");
  emit("hide");
}
</script>

<style lang="scss">
.members-mobile-filters {
  &__badge {
    @apply ms-1.5;
  }

  &__facets {
    @apply space-y-3.5;
  }

  &__reset {
    @apply me-auto;
  }
}
</style>
