<template>
  <div class="options-list-filters">
    <fieldset
      v-for="group in groups"
      :key="group.id"
      class="options-list-filters__group"
      :data-test-id="`options-list-filter-${group.id}`"
    >
      <legend class="options-list-filters__title">
        {{ group.title ?? $t("shared.catalog.product_details.product_configuration.options_list.price") }}
      </legend>

      <VcCheckboxGroup
        class="options-list-filters__values"
        :model-value="getSelectedValues(group.id)"
        @update:model-value="onChange(group.id, $event)"
      >
        <VcCheckbox
          v-for="item in group.values"
          :key="item.value"
          :value="item.value"
          :test-id="`options-list-filter-${group.id}-${item.value}-option`"
        >
          {{ getValueLabel(group, item.value) }}

          <VcBadge class="options-list-filters__count" size="sm" variant="outline" rounded>{{ item.count }}</VcBadge>
        </VcCheckbox>
      </VcCheckboxGroup>
    </fieldset>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { OPTION_PRICE_COLUMN_ID, OPTION_PRICE_FILTER_VALUES } from "../../utilities/configurationOptions";
import type { IOptionFilterGroup, OptionFiltersType } from "../../utilities/configurationOptions";

interface IEmits {
  (event: "update:modelValue", value: OptionFiltersType): void;
}

interface IProps {
  groups: IOptionFilterGroup[];
  modelValue: OptionFiltersType;
}

const emit = defineEmits<IEmits>();
const props = defineProps<IProps>();

const { t } = useI18n();

function getValueLabel(group: IOptionFilterGroup, value: string): string {
  if (group.id !== OPTION_PRICE_COLUMN_ID) {
    return value;
  }

  return value === OPTION_PRICE_FILTER_VALUES.included
    ? t("shared.catalog.product_details.product_configuration.options_list.included")
    : t("shared.catalog.product_details.product_configuration.options_list.extra_cost");
}

function getSelectedValues(groupId: string): string[] {
  return [...(props.modelValue[groupId] ?? [])];
}

function onChange(groupId: string, values: (string | number | object)[]): void {
  emit("update:modelValue", { ...props.modelValue, [groupId]: values.map(String) });
}
</script>

<style lang="scss">
.options-list-filters {
  @apply flex flex-col gap-y-4;

  &__group {
    @apply min-w-0 border-0;
  }

  &__title {
    @apply mb-2 text-sm font-bold text-neutral-950;
  }

  &__values {
    @apply grid grid-cols-1 gap-x-4 gap-y-2;

    @media (width >= theme("screens.md")) {
      @apply grid-cols-2;
    }
  }

  &__count {
    @apply ms-1;
  }
}
</style>
