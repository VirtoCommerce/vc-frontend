<template>
  <div v-if="typeof facetMin === 'number' && typeof facetMax === 'number' && sliderValue" class="slider-filter">
    <VcWidget v-if="mode === 'collapsable'" class="slider-filter-widget" size="xs" collapsible :title="label" collapsed>
      <div>
        <VcSlider
          :value="sliderValue"
          :min="facetMin"
          :max="facetMax"
          :cols="sliderCols"
          show-tooltip-on-col-hover
          cols-height="36px"
          update-on-column-click
          @change="handleSliderChange"
        />
      </div>
    </VcWidget>

    <VcDropdownMenu
      v-if="mode === 'dropdown'"
      :offset-options="4"
      class="slider-filter-dropdown"
      z-index="10"
      max-height="20rem"
      width="15rem"
      :dividers="false"
    >
      <template #trigger="{ opened, triggerProps }">
        <VcButton
          :class="['slider-filter-dropdown__trigger', { 'slider-filter-dropdown__trigger--opened': opened }]"
          size="sm"
          :color="hasSelected ? 'accent' : 'secondary'"
          variant="outline"
          v-bind="triggerProps"
        >
          {{ label }}

          <template #append>
            <span class="slider-filter-dropdown__append">
              <VcBadge v-if="hasSelected" size="sm" rounded color="info"> 1 </VcBadge>

              <VcIcon v-else name="chevron-down" class="slider-filter-dropdown__arrow" />
            </span>
          </template>
        </VcButton>
      </template>

      <template #content>
        <div class="slider-filter-dropdown__slider-wrapper">
          <VcSlider
            :value="sliderValue"
            :min="facetMin"
            :max="facetMax"
            :cols="sliderCols"
            show-tooltip-on-col-hover
            update-on-column-click
            cols-height="36px"
            @change="handleSliderChange"
          />
        </div>
      </template>
    </VcDropdownMenu>
  </div>
</template>

<script setup lang="ts">
import { computed, toRefs } from "vue";
import { useI18n } from "vue-i18n";
import { useCurrency } from "@/core/composables/useCurrency";
import { useLoyaltyCatalogCurrency } from "@/shared/catalog/composables/useLoyaltyCatalogCurrency";
import { PRICE_FACET_NAME } from "@/shared/catalog/constants/catalog";
import type { SearchProductFilterRangeValue, SearchProductFilterResult } from "@/core/api/graphql/types.ts";
import type { FacetItemType } from "@/core/types";

type EmitValueType = [number, number] | [null, number] | [number, null] | [null, null];

interface IProps {
  facet: FacetItemType;
  filter?: SearchProductFilterResult;
  mode: "dropdown" | "collapsable";
}

interface IEmits {
  (event: "update:filter", filters: SearchProductFilterResult): void;
}

const emit = defineEmits<IEmits>();

const props = defineProps<IProps>();

const { facet, filter } = toRefs(props);

const { t } = useI18n();
const { currentCurrency } = useCurrency();
// A loyalty catalog searches in its own currency, so the facet's numbers come in that one.
const loyaltyCurrencyCode = useLoyaltyCatalogCurrency();

/**
 * A price facet with no label set comes labelled with its field name, "price": the heading then names the price in the
 * shopper's language. A label the store set stays.
 */
const label = computed(() => {
  if (facet.value.paramName.toLowerCase() !== PRICE_FACET_NAME) {
    return facet.value.label;
  }

  const priceLabel =
    facet.value.label.toLowerCase() === PRICE_FACET_NAME ? t("common.labels.price") : facet.value.label;
  const currencyCode = loyaltyCurrencyCode.value || currentCurrency.value.code;

  return currencyCode
    ? t("shared.catalog.price_filter.heading", { label: priceLabel, currency: currencyCode })
    : priceLabel;
});

const facetMin = computed(() => {
  return typeof facet.value.statistics?.min === "number" ? Math.floor(facet.value.statistics.min) : undefined;
});

const facetMax = computed(() => {
  return typeof facet.value.statistics?.max === "number" ? Math.ceil(facet.value.statistics.max) : undefined;
});

const sliderValue = computed(() => {
  if (typeof facetMin.value === "number" && typeof facetMax.value === "number") {
    const range = getRangeFromFilter();

    if (typeof range[0] === "number" && typeof range[1] === "number") {
      return range;
    }

    if (typeof range[0] === "number") {
      return [range[0], facetMax.value] as [number, number];
    }

    if (typeof range[1] === "number") {
      return [facetMin.value, range[1]] as [number, number];
    }

    return [facetMin.value, facetMax.value] as [number, number];
  }

  return undefined;
});

const sliderCols = computed(() => {
  return facet.value.values
    .map((item) => {
      const from = item.from ?? null;
      const to = item.to ?? null;

      // Create the correct union type based on which values are present
      let value: [null, number] | [number, number] | [number, null];

      if (from === null && to !== null) {
        value = [null, to];
      } else if (from !== null && to === null) {
        value = [from, null];
      } else if (from !== null && to !== null) {
        value = [from, to];
      } else {
        // Skip items with no valid range
        return null;
      }

      return {
        count: item.count ?? 0,
        value,
      };
    })
    .filter((item) => item !== null);
});

const hasSelected = computed(() => {
  return !!filter.value;
});

function handleSliderChange(value: [number, number] | [number]) {
  const doubleValue = value.length === 2 ? value : [value[0], value[0]];

  if (doubleValue[0] === facetMin.value && doubleValue[1] === facetMax.value) {
    applyRange([null, null]);
    return;
  }

  if (doubleValue[0] === facetMin.value && doubleValue[1] !== facetMax.value) {
    applyRange([null, doubleValue[1]]);
    return;
  }

  if (doubleValue[0] !== facetMin.value && doubleValue[1] === facetMax.value) {
    applyRange([doubleValue[0], null]);
    return;
  }

  applyRange([doubleValue[0], doubleValue[1]]);
}

function getRangeFromFilter(): EmitValueType {
  if (filter.value?.rangeValues?.length === 1) {
    const rangeValue = filter.value.rangeValues[0];
    return getBounceFromRange(rangeValue);
  }

  return [null, null];
}

function getBounceFromRange(rangeValue: SearchProductFilterRangeValue): EmitValueType {
  const { lower, upper, includeLowerBound, includeUpperBound } = rangeValue;

  const lowerNum = lower ? Number(lower) : null;
  const upperNum = upper ? Number(upper) : null;

  if (includeLowerBound && includeUpperBound) {
    return [
      typeof lowerNum === "number" && isFinite(lowerNum) ? lowerNum : null,
      typeof upperNum === "number" && isFinite(upperNum) ? upperNum : null,
    ];
  }

  return [null, null];
}

function applyRange(range: [number | null, number | null]) {
  const from = typeof range[0] == "number" ? range[0] : undefined;
  const to = typeof range[1] == "number" ? range[1] : undefined;

  const newFilter: SearchProductFilterResult = {
    isGenerated: false,
    filterType: facet.value.type,
    name: facet.value.paramName,
    rangeValues:
      from === undefined && to === undefined
        ? []
        : [
            {
              lower: from?.toString(),
              upper: to?.toString(),
              includeLowerBound: true,
              includeUpperBound: true,
            },
          ],
  };

  emit("update:filter", newFilter);
}
</script>

<style lang="scss">
.slider-filter-dropdown {
  $opened: "";

  @apply shrink-0;

  &__trigger {
    width: max-content;

    &--opened {
      $opened: &;
    }
  }

  &__append {
    @apply ms-2;
  }

  &__arrow {
    @apply transition-transform;

    #{$opened} & {
      @apply rotate-180;
    }
  }

  &__slider-wrapper {
    @apply p-4;
  }
}
</style>
