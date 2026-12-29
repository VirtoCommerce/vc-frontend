<template>
  <div class="members-desktop-filters">
    <VcButton
      ref="triggerElement"
      :disabled="loading"
      variant="outline"
      :min-width="appliedCount ? '4.25rem' : undefined"
      @click="open = !open"
    >
      <span>{{ $t("common.buttons.filters") }}</span>

      <template #append>
        <transition name="slide-fade-right">
          <VcBadge
            v-if="appliedCount"
            :color="loading ? 'neutral' : 'primary'"
            variant="solid"
            class="members-desktop-filters__badge"
            rounded
          >
            {{ appliedCount }}
          </VcBadge>
        </transition>
      </template>
    </VcButton>

    <div v-if="open" ref="dropdownElement" class="members-desktop-filters__dropdown">
      <VcDialog dividers size="xs">
        <VcDialogHeader @close="$emit('hide')">
          {{ $t("pages.company.members.filters") }}
        </VcDialogHeader>

        <VcDialogContent>
          <div class="members-desktop-filters__facets">
            <FacetItem
              v-for="(facet, index) in facets"
              :key="index"
              :model-value="facet"
              class="members-desktop-filters__facet"
              @update:model-value="updateFacet(index, $event)"
            />
          </div>
        </VcDialogContent>

        <VcDialogFooter>
          <VcButton
            :disabled="!appliedCount && !dirty"
            color="secondary"
            variant="outline"
            min-width="6.25rem"
            @click="handleReset"
          >
            {{ $t("common.buttons.reset") }}
          </VcButton>

          <VcButton :disabled="!appliedCount && !dirty" variant="outline" min-width="6.25rem" @click="$emit('hide')">
            {{ $t("common.buttons.cancel") }}
          </VcButton>

          <VcButton :disabled="!dirty" min-width="6.25rem" @click="handleApply">
            {{ $t("common.buttons.apply") }}
          </VcButton>
        </VcDialogFooter>
      </VcDialog>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onClickOutside } from "@vueuse/core";
import { shallowRef } from "vue";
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

const triggerElement = shallowRef<HTMLElement | null>(null);
const dropdownElement = shallowRef<HTMLElement | null>(null);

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

// Closes without `hide`, so the selected facets stay for the next opening.
onClickOutside(
  dropdownElement,
  () => {
    open.value = false;
  },
  { ignore: [triggerElement] },
);
</script>

<style lang="scss">
.members-desktop-filters {
  @apply relative;

  &__badge {
    @apply ms-1.5;
  }

  &__dropdown {
    @apply absolute end-0 z-[1] mt-2 w-[27.5rem];
  }

  &__facets {
    @apply flex gap-5;
  }

  &__facet {
    @apply w-0 grow;
  }
}
</style>
