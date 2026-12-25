<template>
  <VcTabSwitchGroup :model-value="shownSort" class="category-sort" :aria-label="$t('common.buttons.sort_by')">
    <VcTabSwitch
      v-for="option in tabOptions"
      :key="option.id"
      :value="option.id"
      :label="getShortName(option)"
      :disabled="loading"
      size="sm"
      :data-test-id="`sort-tab-${option.id || 'default'}`"
      @change="select"
    />
  </VcTabSwitchGroup>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { PRODUCT_SORTING_LIST } from "@/core/constants";
import type { IProductSortingOption } from "@/shared/catalog/composables/useProductSortings";

interface IEmits {
  (event: "change", value: string): void;
}

interface IProps {
  options: IProductSortingOption[];
  loading?: boolean;
}

const emit = defineEmits<IEmits>();

const props = defineProps<IProps>();

const model = defineModel<string>();

const { t } = useI18n();

// The backend confirms a sort only with its response, so the clicked tab stays checked until the fetch ends.
const pendingSort = ref<string>();
const shownSort = computed(() => pendingSort.value ?? model.value);

// A sorting hidden from the tabs still shows while it is the applied sort (a shared link, a saved URL).
const tabOptions = computed(() =>
  props.options.filter((option) => !findSorting(option.id)?.hiddenInTabs || option.id === shownSort.value),
);

function findSorting(id: string) {
  return PRODUCT_SORTING_LIST.find((sorting) => sorting.id === id);
}

// A tab shows the short caption, which is also its accessible name (WCAG 2.5.3).
function getShortName(option: IProductSortingOption): string {
  const key = findSorting(option.id)?.shortName;

  return key ? t(key) : option.name;
}

function select(value: string): void {
  if (value === shownSort.value) {
    return;
  }

  pendingSort.value = value;
  model.value = value;
  emit("change", value);
}

watch(
  () => props.loading,
  (loading, wasLoading) => {
    if (wasLoading && !loading) {
      pendingSort.value = undefined;
    }
  },
);

watch(model, (value) => {
  if (value !== pendingSort.value) {
    pendingSort.value = undefined;
  }
});
</script>
