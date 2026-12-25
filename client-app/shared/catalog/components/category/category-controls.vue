<template>
  <div class="category-controls">
    <!-- Purchased before -->
    <VcTooltip v-if="isPurchasedBeforeEnabled">
      <template #trigger>
        <div class="category-controls__switch">
          <VcSwitch
            v-model="savedPurchasedBefore"
            :disabled="loading"
            size="sm"
            label-position="right"
            data-test-id="purchased-before-checkbox-filter"
            @change="$emit('applyPurchasedBefore')"
          >
            <span
              class="category-controls__label"
              :class="{
                'category-controls__label--muted': !savedPurchasedBefore,
              }"
            >
              {{ $t("pages.catalog.purchased_before_filter_card.checkbox_label") }}
            </span>
          </VcSwitch>
        </div>
      </template>

      <template #content>
        {{ $t("pages.catalog.purchased_before_filter_card.tooltip_text") }}
      </template>
    </VcTooltip>

    <!-- In Stock -->
    <VcTooltip>
      <template #trigger>
        <div class="category-controls__switch">
          <VcSwitch
            v-model="savedInStock"
            :disabled="loading"
            size="sm"
            label-position="right"
            @change="$emit('applyInStock')"
          >
            <span
              class="category-controls__label"
              :class="{
                'category-controls__label--muted': !savedInStock,
              }"
            >
              {{ $t("pages.catalog.instock_filter_card.title") }}
            </span>
          </VcSwitch>
        </div>
      </template>

      <template #content>
        {{ $t("pages.catalog.instock_filter_card.tooltip_text") }}
      </template>
    </VcTooltip>

    <!-- Branch availability: opens the branches modal; on while branches are saved, never toggled by itself -->
    <VcTooltip width="13rem">
      <template #trigger>
        <div class="category-controls__switch">
          <VcSwitch
            :model-value="!!savedBranches.length"
            :disabled="loading"
            size="sm"
            label-position="right"
            @change="$emit('openBranchesModal', false)"
          >
            <i18n-t
              keypath="pages.catalog.branch_availability_filter_card.available_in"
              tag="span"
              class="category-controls__availability"
              :class="{
                'category-controls__availability--muted': !savedBranches.length,
              }"
              scope="global"
            >
              <span
                class="category-controls__branches"
                :class="{ 'category-controls__branches--active': savedBranches.length }"
              >
                {{ $t("pages.catalog.branch_availability_filter_card.branches", { n: savedBranches.length }) }}
              </span>
            </i18n-t>
          </VcSwitch>
        </div>
      </template>

      <template #content>
        {{ $t("pages.catalog.branch_availability_filter_card.select_branch_text") }}
      </template>
    </VcTooltip>
  </div>
</template>

<script setup lang="ts">
import { usePurchasedBefore } from "@/shared/catalog/composables";

defineEmits<IEmits>();

defineProps<IProps>();

const { isPurchasedBeforeEnabled } = usePurchasedBefore();

interface IEmits {
  (event: "openBranchesModal", value: boolean): void;
  (event: "applyInStock"): void;
  (event: "applyPurchasedBefore"): void;
}

const savedInStock = defineModel<boolean>();
const savedPurchasedBefore = defineModel<boolean>("purchased-before");

interface IProps {
  savedBranches: string[];
  loading: boolean;
}
</script>

<style lang="scss">
.category-controls {
  @apply flex flex-wrap items-center gap-x-4 gap-y-2;

  @media (min-width: theme("screens.xl")) {
    @apply gap-x-6;
  }

  // A block-level box around the switch, so the tooltip's trigger is exactly as tall as the switch.
  &__switch {
    @apply flex;
  }

  &__label {
    @apply whitespace-nowrap text-sm;

    &--muted {
      @apply text-neutral;
    }
  }

  &__availability {
    @apply whitespace-nowrap text-sm;

    &--muted {
      @apply text-neutral;
    }
  }

  &__branches {
    &--active {
      @apply font-bold;

      color: var(--link-color);
    }
  }
}
</style>
