<template>
  <fieldset ref="root" class="options-list" :aria-label="section.name">
    <div class="options-list__toolbar">
      <VcInput
        ref="searchInput"
        v-model="search"
        class="options-list__search"
        size="sm"
        clearable
        hide-details
        :placeholder="$t('shared.catalog.product_details.product_configuration.options_list.search_placeholder')"
        :aria-label="$t('shared.catalog.product_details.product_configuration.options_list.search_aria_label')"
        test-id-input="options-list-search-input"
      >
        <template #prepend>
          <VcIcon name="search" size="sm" />
        </template>
      </VcInput>

      <template v-if="filterGroups.length">
        <VcButton
          v-if="isMobile"
          ref="filtersButton"
          class="options-list__filters-button"
          variant="outline"
          color="secondary"
          size="sm"
          prepend-icon="filter"
          :aria-expanded="isSidebarVisible"
          data-test-id="options-list-filters-button"
          @click="openSidebar"
        >
          {{ $t("common.buttons.filters") }}

          <VcBadge v-if="chips.length" size="sm" rounded color="info" data-test-id="options-list-filters-count">
            {{ chips.length }}
          </VcBadge>
        </VcButton>

        <VcPopover
          v-else
          class="options-list__popover"
          placement="bottom-end"
          role="dialog"
          shadow
          enable-teleport
          z-index="10"
          bg-color="var(--color-additional-50)"
          :offset-options="8"
          :aria-label="$t('common.buttons.filters')"
          @toggle="onPopoverToggle"
        >
          <template #trigger="{ triggerProps }">
            <VcButton
              ref="filtersButton"
              class="options-list__filters-button"
              variant="outline"
              color="secondary"
              size="sm"
              prepend-icon="filter"
              data-test-id="options-list-filters-button"
              v-bind="triggerProps"
            >
              {{ $t("common.buttons.filters") }}

              <VcBadge v-if="chips.length" size="sm" rounded color="info" data-test-id="options-list-filters-count">
                {{ chips.length }}
              </VcBadge>
            </VcButton>
          </template>

          <template #content="{ close }">
            <div ref="filtersPanel" class="options-list__panel">
              <OptionsListFilters v-model="pendingFilters" :groups="filterGroups" />

              <div class="options-list__panel-actions">
                <VcButton
                  variant="outline"
                  color="secondary"
                  size="sm"
                  data-test-id="options-list-reset-button"
                  @click="resetFilters(close)"
                >
                  {{ $t("common.buttons.reset") }}
                </VcButton>

                <VcButton size="sm" data-test-id="options-list-apply-button" @click="applyFilters(close)">
                  {{ $t("common.buttons.apply") }}
                </VcButton>
              </div>
            </div>
          </template>
        </VcPopover>
      </template>
    </div>

    <div ref="body" class="options-list__body" data-test-id="options-list-body">
      <div v-if="chips.length" class="options-list__chips">
        <VcChip
          v-for="chip in chips"
          :key="chip.key"
          size="sm"
          color="secondary"
          closable
          :close-button-aria-label="
            $t('shared.catalog.product_details.product_configuration.options_list.remove_filter', { value: chip.label })
          "
          :data-test-id="`options-list-${chip.key}-chip`"
          @close="removeFilter(chip.groupId, chip.value)"
        >
          {{ chip.label }}
        </VcChip>

        <VcChip
          size="sm"
          color="secondary"
          variant="outline"
          clickable
          icon="rotate-ccw"
          data-test-id="options-list-reset-filters-chip"
          @click="onResetChipClick"
        >
          {{ $t("common.buttons.reset_filters") }}
        </VcChip>
      </div>

      <output v-if="!hasMatches" class="options-list__empty" data-test-id="options-list-empty">
        <span>{{ $t("shared.catalog.product_details.product_configuration.options_list.no_results") }}</span>

        <VcButton
          v-if="hasCriteria"
          variant="ghost"
          size="xs"
          data-test-id="options-list-reset-criteria-button"
          @click="resetAll"
        >
          {{ $t("common.buttons.reset_filters") }}
        </VcButton>
      </output>

      <VcTable
        v-if="rows.length"
        class="options-list__table"
        :items="rows"
        :sort="sort ?? NO_SORT"
        bordered
        mobile-bordered
        hide-default-footer
        @header-click="onHeaderClick"
      >
        <VcTableColumn id="select" width="3.5rem">
          <template #header>
            <span class="options-list__hidden-title">
              {{ $t("shared.catalog.product_details.product_configuration.options_list.select_column") }}
            </span>
          </template>
        </VcTableColumn>

        <VcTableColumn id="image" width="4.5rem">
          <template #header>
            <span class="options-list__hidden-title">
              {{ $t("shared.catalog.product_details.product_configuration.options_list.image_column") }}
            </span>
          </template>
        </VcTableColumn>

        <VcTableColumn
          :id="OPTION_NAME_COLUMN_ID"
          sortable
          :title="$t('shared.catalog.product_details.product_configuration.options_list.name_column')"
        />

        <VcTableColumn v-for="column in columns" :id="column.id" :key="column.id" sortable :title="column.title" />

        <VcTableColumn
          :id="OPTION_PRICE_COLUMN_ID"
          sortable
          align="right"
          :title="$t('shared.catalog.product_details.product_configuration.options_list.price')"
        />

        <template #desktop-item="{ item }">
          <tr
            class="options-list__row"
            :class="{ 'options-list__row--selected': isRowSelected(item) }"
            :data-option-id="item.id"
          >
            <td class="options-list__cell options-list__cell--radio">
              <VcRadioButton
                :name="sectionName"
                :value="item.id"
                :model-value="selectedId"
                :aria-label="getRowLabel(item)"
                :test-id-input="`options-list-${item.id}-option`"
                @change="onRadioChange"
              />
            </td>

            <template v-if="item.option">
              <td class="options-list__cell options-list__cell--image">
                <VcImage
                  class="options-list__image"
                  size-suffix="sm"
                  lazy
                  alt=""
                  :src="item.option.product?.imgSrc ?? undefined"
                />
              </td>

              <td class="options-list__cell options-list__cell--name">{{ item.name }}</td>

              <td v-for="column in columns" :key="column.id" class="options-list__cell">
                {{ item.values[column.id] }}
              </td>

              <td class="options-list__cell options-list__cell--price">
                <OptionsListPrice :option="item.option" />
              </td>
            </template>

            <td v-else class="options-list__cell options-list__cell--name" :colspan="columns.length + 3">
              {{ $t("shared.catalog.product_details.product_configuration.none") }}
            </td>
          </tr>
        </template>

        <template #mobile-item="{ item }">
          <div
            class="options-list__mobile-row"
            :class="{ 'options-list__mobile-row--selected': isRowSelected(item) }"
            :data-option-id="item.id"
          >
            <VcRadioButton
              class="options-list__mobile-radio"
              :name="sectionName"
              :value="item.id"
              :model-value="selectedId"
              :test-id-input="`options-list-${item.id}-option`"
              @change="onRadioChange"
            >
              <span class="options-list__mobile-option">
                <VcImage
                  v-if="item.option"
                  class="options-list__image"
                  size-suffix="sm"
                  lazy
                  alt=""
                  :src="item.option.product?.imgSrc ?? undefined"
                />

                <span class="options-list__mobile-content">
                  <span class="options-list__mobile-name">{{ getRowLabel(item) }}</span>

                  <span v-if="item.option" class="options-list__mobile-details">
                    <span v-if="item.summary">{{ item.summary }}</span>

                    <OptionsListPrice :option="item.option" />
                  </span>
                </span>
              </span>
            </VcRadioButton>
          </div>
        </template>
      </VcTable>
    </div>

    <VcPopupSidebar v-if="isMobile" :is-visible="isSidebarVisible" trap-focus @hide="closeSidebar">
      <OptionsListFilters v-model="pendingFilters" :groups="filterGroups" />

      <template #footer>
        <VcButton
          class="options-list__sidebar-reset"
          variant="outline"
          color="secondary"
          size="sm"
          data-test-id="options-list-reset-button"
          @click="resetFilters(closeSidebar)"
        >
          {{ $t("common.buttons.reset") }}
        </VcButton>

        <VcButton
          size="sm"
          min-width="6.25rem"
          data-test-id="options-list-apply-button"
          @click="applyFilters(closeSidebar)"
        >
          {{ $t("common.buttons.apply") }}
        </VcButton>
      </template>
    </VcPopupSidebar>
  </fieldset>
</template>

<script setup lang="ts">
import { onKeyStroke, useBreakpoints, useEventListener, usePreferredReducedMotion } from "@vueuse/core";
import { cloneDeep } from "lodash-es";
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { BREAKPOINTS } from "@/ui-kit/constants";
import {
  filterOptions,
  getOptionColumns,
  getOptionFilterValueLabel,
  getOptionColumnValue,
  getOptionFilterGroups,
  OPTION_NAME_COLUMN_ID,
  OPTION_PRICE_COLUMN_ID,
  sortOptions,
} from "../../utilities/configurationOptions";
import OptionsListFilters from "./options-list-filters.vue";
import OptionsListPrice from "./options-list-price.vue";
import type { OptionFiltersType, OptionsType, OptionType } from "../../utilities/configurationOptions";
import type { ConfigurationSectionType } from "@/core/api/graphql/types";
import type { ComponentPublicInstance, DeepReadonly } from "vue";

interface IEmits {
  /** `undefined` means the "None" choice of an optional section. */
  (e: "select", productId: string | undefined): void;
}

interface IProps {
  section: DeepReadonly<ConfigurationSectionType>;
  /** Selected option product id. */
  modelValue?: string;
  /** Native radio group name; the accessible name of the list is the section name. */
  sectionName: string;
}

type OptionRowType = {
  id: string;
  option?: OptionType;
  name: string;
  /** Values of the property columns by column id. */
  values: Record<string, string>;
  /** The first property values of the row, for the compact mobile layout. */
  summary: string;
};

interface IFilterChip {
  key: string;
  groupId: string;
  value: string;
  label: string;
}

const emit = defineEmits<IEmits>();
const props = defineProps<IProps>();

const NONE_ROW_ID = "__none__";
const NO_SORT: VcTableSortInfoType = { column: "", direction: "asc" };
const SUMMARY_VALUES_COUNT = 2;
const SUMMARY_SEPARATOR = " · ";
const HEIGHT_ANIMATION_DURATION = 300;

const { t } = useI18n();

const isMobile = useBreakpoints(BREAKPOINTS).smaller("md");
const root = useTemplateRef<HTMLElement>("root");
const filtersButton = useTemplateRef<ComponentPublicInstance>("filtersButton");
const filtersPanel = useTemplateRef<HTMLElement>("filtersPanel");
const searchInput = useTemplateRef<{ inputElement: HTMLInputElement | null }>("searchInput");
const body = useTemplateRef<HTMLElement>("body");
const prefersReducedMotion = usePreferredReducedMotion();
let heightAnimation: Animation | undefined;
let heightBefore = 0;

const search = ref<string>();
const appliedFilters = ref<OptionFiltersType>({});
const pendingFilters = ref<OptionFiltersType>({});
const sort = ref<VcTableSortInfoType>();
const isSidebarVisible = ref(false);

const options = computed<OptionsType>(() =>
  (props.section.options ?? []).filter((option): option is OptionType => !!option?.product),
);

const columns = computed(() => getOptionColumns(options.value));

// Counts follow the unapplied selection, so the panel shows what each checkbox would leave in the list.
const filterGroups = computed(() =>
  getOptionFilterGroups(options.value, { search: search.value, filters: pendingFilters.value }),
);

const visibleOptions = computed(() => {
  const filtered = filterOptions(options.value, {
    search: search.value,
    filters: appliedFilters.value,
    selectedProductId: props.modelValue,
  });

  return sort.value
    ? sortOptions(filtered, { columnId: sort.value.column, direction: sort.value.direction })
    : filtered;
});

// The selected option stays in the list whatever the criteria, so it must not hide that nothing else matches.
const hasMatches = computed(
  () => filterOptions(options.value, { search: search.value, filters: appliedFilters.value }).length > 0,
);

const rows = computed<OptionRowType[]>(() => {
  const optionRows = visibleOptions.value.map((option) => {
    const values = Object.fromEntries(columns.value.map(({ id }) => [id, getOptionColumnValue(option, id) ?? ""]));

    return {
      id: option.product?.id ?? "",
      option,
      name: option.product?.name ?? "",
      values,
      summary: Object.values(values).filter(Boolean).slice(0, SUMMARY_VALUES_COUNT).join(SUMMARY_SEPARATOR),
    };
  });

  return props.section.isRequired
    ? optionRows
    : [...optionRows, { id: NONE_ROW_ID, name: "", values: {}, summary: "" }];
});

const selectedId = computed(() => props.modelValue ?? (props.section.isRequired ? "" : NONE_ROW_ID));

const chips = computed<IFilterChip[]>(() =>
  filterGroups.value.flatMap((group) =>
    (appliedFilters.value[group.id] ?? []).map((value) => ({
      key: `${group.id}-${value}`,
      groupId: group.id,
      value,
      label: getOptionFilterValueLabel(group.id, value, t),
    })),
  ),
);

const hasCriteria = computed(() => !!search.value?.trim() || chips.value.length > 0);

const layoutKey = computed(() => `${rows.value.length}|${hasMatches.value}|${chips.value.length}`);

function isRowSelected(row: OptionRowType): boolean {
  return row.id === selectedId.value;
}

function getRowLabel(row: OptionRowType): string {
  return row.option ? row.name : t("shared.catalog.product_details.product_configuration.none");
}

function selectRow(rowId: string): void {
  if (rowId !== selectedId.value) {
    emit("select", rowId === NONE_ROW_ID ? undefined : rowId);
  }
}

function onRadioChange(value: string): void {
  selectRow(value);
}

function onHeaderClick(info: VcTableSortInfoType): void {
  sort.value = info;
}

function onPopoverToggle(opened: boolean): void {
  if (opened) {
    pendingFilters.value = cloneDeep(appliedFilters.value);
  }
}

function openSidebar(): void {
  pendingFilters.value = cloneDeep(appliedFilters.value);
  isSidebarVisible.value = true;
}

async function closeSidebar(): Promise<void> {
  isSidebarVisible.value = false;

  await nextTick();
  focusFiltersButton();
}

function applyFilters(close: () => void): void {
  appliedFilters.value = cloneDeep(pendingFilters.value);
  close();
}

function resetFilters(close?: () => void): void {
  appliedFilters.value = {};
  pendingFilters.value = {};
  close?.();
}

function resetAll(): void {
  search.value = "";
  resetFilters();
  focusSearch();
}

function focusSearch(): void {
  searchInput.value?.inputElement?.focus();
}

function focusFiltersButton(): void {
  filtersButton.value?.$el.focus();
}

function removeFilter(groupId: string, value: string): void {
  appliedFilters.value = {
    ...appliedFilters.value,
    [groupId]: (appliedFilters.value[groupId] ?? []).filter((item) => item !== value),
  };
  focusFiltersButton();
}

function onResetChipClick(): void {
  resetFilters();
  focusFiltersButton();
}

// Pointer convenience on the desktop rows; the keyboard reaches every option through its radio.
useEventListener(root, "click", (event: MouseEvent) => {
  const target = event.target;

  if (!(target instanceof Element) || target.closest("input, label, button, a")) {
    return;
  }

  const rowId = target.closest<HTMLElement>("[data-option-id]")?.dataset.optionId;

  if (rowId) {
    selectRow(rowId);
  }
});

onKeyStroke("Escape", () => {
  if (isSidebarVisible.value) {
    void closeSidebar();
  }
});

// The height is read before the narrowed list renders (sync) and again after it (post), and the page below follows it smoothly.
watch(
  layoutKey,
  () => {
    heightBefore = body.value?.offsetHeight ?? 0;
  },
  { flush: "sync" },
);

watch(
  layoutKey,
  () => {
    const element = body.value;

    if (!element || typeof element.animate !== "function" || prefersReducedMotion.value === "reduce") {
      return;
    }

    heightAnimation?.cancel();
    const heightAfter = element.offsetHeight;

    if (heightBefore !== heightAfter) {
      heightAnimation = element.animate(
        { height: [`${heightBefore}px`, `${heightAfter}px`], overflow: ["hidden", "hidden"] },
        { duration: HEIGHT_ANIMATION_DURATION, easing: "ease-in-out" },
      );
    }
  },
  { flush: "post" },
);

// The Filters button and its panel are swapped for their counterparts, so focus on them would fall to the page.
watch(isMobile, async () => {
  const hadFiltersFocus =
    isSidebarVisible.value ||
    filtersButton.value?.$el === document.activeElement ||
    !!filtersPanel.value?.contains(document.activeElement);

  isSidebarVisible.value = false;

  if (hadFiltersFocus) {
    await nextTick();
    focusFiltersButton();
  }
});
</script>

<style lang="scss">
.options-list {
  $selected: "";
  $mobileSelected: "";

  --options-list-selected-bg-color: var(--vc-table-selected-bg-color, theme("colors.accent.50"));
  --vc-radio-button-base-color: theme("colors.accent.500");

  // A fieldset would otherwise not shrink below its content.
  @apply flex flex-col gap-y-3 min-w-0;

  &__toolbar {
    @apply flex items-center gap-x-3;
  }

  &__search {
    @apply flex-1 min-w-0;
  }

  &__filters-button {
    @apply flex-none;
  }

  &__popover {
    @apply flex-none w-auto;
  }

  // The popover is teleported out of the section, so its padding is set here and not through the kit's token.
  &__panel {
    @apply flex flex-col gap-y-4 p-4 w-[23.25rem] max-w-[calc(100vw-3rem)];
  }

  &__panel-actions {
    @apply flex justify-end gap-x-2;
  }

  &__sidebar-reset {
    @apply me-auto;
  }

  &__body {
    @apply flex flex-col gap-y-3;
  }

  &__chips {
    @apply flex flex-wrap items-center gap-2;
  }

  &__empty {
    @apply flex flex-wrap items-center gap-x-2 text-sm text-neutral-700;
  }

  &__hidden-title {
    @apply sr-only;
  }

  &__row {
    --bg-color: transparent;

    @apply cursor-pointer bg-[--bg-color];

    &:not(:last-child) {
      @apply border-b border-neutral-200;
    }

    &:hover {
      --bg-color: var(--vc-table-row-hover-bg-color, theme("colors.neutral.50"));
    }

    &--selected {
      $selected: &;

      &,
      &:hover {
        --bg-color: var(--options-list-selected-bg-color);
      }
    }
  }

  &__cell {
    @apply px-4 py-2 align-middle;

    &--radio {
      @apply px-3;
    }

    &--name {
      #{$selected} & {
        @apply font-bold;
      }
    }

    &--image {
      @apply w-[4.5rem];
    }

    &--price {
      @apply text-end whitespace-nowrap;
    }
  }

  &__image {
    --vc-image-object-fit: cover;

    @apply block size-10 rounded-[--vc-radius] border border-neutral-200;
  }

  &__mobile-row {
    @apply px-4 py-3 bg-additional-50;

    &:not(:last-child) {
      @apply border-b border-neutral-200;
    }

    &--selected {
      $mobileSelected: &;

      @apply bg-[--options-list-selected-bg-color];
    }
  }

  &__mobile-radio {
    @apply w-full;
  }

  &__mobile-option {
    @apply flex items-center gap-x-3;
  }

  &__mobile-content {
    @apply flex min-w-0 flex-col gap-y-0.5;
  }

  &__mobile-name {
    @apply text-sm text-neutral-950 [word-break:break-word];

    #{$mobileSelected} & {
      @apply font-bold;
    }
  }

  &__mobile-details {
    @apply flex flex-wrap items-baseline gap-x-3 text-xs text-neutral-700;
  }
}
</style>
