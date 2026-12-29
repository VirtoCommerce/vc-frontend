<template>
  <div class="members-filters">
    <VcButton
      ref="triggerElement"
      :disabled="loading"
      :icon="isMobile"
      :variant="isMobile ? 'solid' : 'outline'"
      :min-width="appliedCount ? '4.25rem' : undefined"
      :aria-label="triggerLabel"
      :aria-expanded="open"
      @click="open = !open"
    >
      <VcIcon v-if="isMobile" name="filter" />

      <span v-else>{{ $t("common.buttons.filters") }}</span>

      <template #append>
        <transition :name="isMobile ? 'fade' : 'slide-fade-right'">
          <VcBadge
            v-if="appliedCount"
            :color="loading ? 'neutral' : 'primary'"
            :variant="isMobile ? 'outline' : 'solid'"
            class="members-filters__badge"
            rounded
          >
            {{ appliedCount }}
          </VcBadge>
        </transition>
      </template>
    </VcButton>

    <div v-if="open && !isMobile" ref="dropdownElement" class="members-filters__dropdown">
      <VcDialog dividers size="xs">
        <VcDialogHeader @close="cancel">
          {{ $t("pages.company.members.filters") }}
        </VcDialogHeader>

        <VcDialogContent>
          <div class="members-filters__facets members-filters__facets--row">
            <FacetItem
              v-for="(facet, index) in facets"
              :key="index"
              :model-value="facet"
              class="members-filters__facet"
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
            @click="reset"
          >
            {{ $t("common.buttons.reset") }}
          </VcButton>

          <VcButton :disabled="!appliedCount && !dirty" variant="outline" min-width="6.25rem" @click="cancel">
            {{ $t("common.buttons.cancel") }}
          </VcButton>

          <VcButton :disabled="!dirty" min-width="6.25rem" @click="apply">
            {{ $t("common.buttons.apply") }}
          </VcButton>
        </VcDialogFooter>
      </VcDialog>
    </div>

    <VcPopupSidebar :is-visible="open && isMobile" @hide="cancel">
      <div class="members-filters__facets members-filters__facets--stack">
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
          class="members-filters__reset"
          variant="outline"
          color="secondary"
          size="sm"
          icon="reset"
          :title="$t('common.buttons.reset')"
          @click="reset"
        />

        <VcButton :disabled="!appliedCount && !dirty" variant="outline" size="sm" min-width="6.25rem" @click="cancel">
          {{ $t("common.buttons.cancel") }}
        </VcButton>

        <VcButton :disabled="!dirty" size="sm" min-width="6.25rem" @click="apply">
          {{ $t("common.buttons.apply") }}
        </VcButton>
      </template>
    </VcPopupSidebar>
  </div>
</template>

<script setup lang="ts">
import { onClickOutside, useBreakpoints } from "@vueuse/core";
import { computed, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { FacetItem } from "@/shared/common";
import { BREAKPOINTS } from "@/ui-kit/constants";
import type { FacetItemType } from "@/core/types";
import type { ComponentPublicInstance } from "vue";

interface IEmits {
  (event: "apply"): void;
  (event: "reset"): void;
  /** The selection that is not applied is to be dropped. */
  (event: "cancel"): void;
}

interface IProps {
  appliedCount: number;
  /** The selection differs from the applied one. */
  dirty?: boolean;
  loading?: boolean;
}

const emit = defineEmits<IEmits>();

const props = defineProps<IProps>();

const facets = defineModel<FacetItemType[]>("facets", { required: true });
const open = defineModel<boolean>("open", { default: false });

const { t } = useI18n();
const breakpoints = useBreakpoints(BREAKPOINTS);

const isMobile = breakpoints.smaller("lg");

const triggerElement = useTemplateRef<ComponentPublicInstance>("triggerElement");
const dropdownElement = useTemplateRef<HTMLElement>("dropdownElement");

// The label replaces the content of the icon-only trigger, the badge included.
const triggerLabel = computed<string | undefined>(() => {
  if (!isMobile.value) {
    return undefined;
  }

  const label = t("common.buttons.filters");

  return props.appliedCount ? `${label} ${props.appliedCount}` : label;
});

function updateFacet(index: number, facet: FacetItemType): void {
  facets.value = facets.value.map((item, itemIndex) => (itemIndex === index ? facet : item));
}

function cancel(): void {
  emit("cancel");
  open.value = false;
}

function apply(): void {
  emit("apply");
  open.value = false;
}

function reset(): void {
  emit("reset");
  open.value = false;
}

// Closes without `cancel`, so the selected facets stay for the next opening.
onClickOutside(
  dropdownElement,
  () => {
    open.value = false;
  },
  { ignore: [triggerElement] },
);
</script>

<style lang="scss">
.members-filters {
  @apply relative;

  &__badge {
    @apply ms-1.5;
  }

  &__dropdown {
    @apply absolute end-0 z-[1] mt-2 w-[27.5rem];
  }

  &__facets {
    &--row {
      @apply flex gap-5;
    }

    &--stack {
      @apply flex flex-col gap-y-3.5;
    }
  }

  &__facet {
    @apply w-0 grow;
  }

  &__reset {
    @apply me-auto;
  }
}
</style>
