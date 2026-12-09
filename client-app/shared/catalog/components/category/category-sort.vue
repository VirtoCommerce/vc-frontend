<template>
  <VcTabSwitchGroup :model-value="shownSort" class="category-sort" :aria-label="$t('common.buttons.sort_by')">
    <VcTabSwitch
      v-for="option in tabOptions"
      :key="option.id"
      :value="option.id"
      :label="getShortName(option)"
      :aria-label="option.name"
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

// A tab shows the short caption; the sorting's full name stays its accessible name.
const SHORT_NAME_KEYS: Record<string, string> = {
  "price-ascending": "shared.sorting.short.price_low_to_high",
  "price-descending": "shared.sorting.short.price_high_to_low",
  "createddate-descending": "shared.sorting.short.date_new_to_old",
};

// Not offered as tabs, but one still shows while it is the applied sort (a shared link, a saved URL).
const HIDDEN_SORTINGS = new Set(["name-ascending", "name-descending", "createddate-ascending"]);

const { t } = useI18n();

// The backend confirms a sort only with its response, so the clicked tab stays checked until the fetch ends.
const pendingSort = ref<string>();
const shownSort = computed(() => pendingSort.value ?? model.value);

const tabOptions = computed(() =>
  props.options.filter((option) => !HIDDEN_SORTINGS.has(option.id) || option.id === shownSort.value),
);

function getShortName(option: IProductSortingOption): string {
  const key = SHORT_NAME_KEYS[option.id];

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
