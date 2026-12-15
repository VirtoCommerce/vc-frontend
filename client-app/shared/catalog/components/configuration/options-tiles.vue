<template>
  <div class="options-tiles">
    <VcVariantPickerGroup
      v-if="isShortList"
      type="text"
      size="sm"
      test-id="options-row"
      :model-value="selectedLabel"
      :name="sectionName"
      :aria-label="section.name"
      @update:model-value="onSelectLabel"
    >
      <VcVariantPicker
        v-for="option in productOptions"
        :key="option.product.id"
        :value="getLabel(option)"
        is-available
        test-id="product-option"
      />

      <VcVariantPicker v-if="isOptional" :value="noneLabel" is-available test-id="none-option" />
    </VcVariantPickerGroup>

    <VcVariantPickerGroup
      v-else
      class="options-tiles__group"
      :class="`options-tiles__group--${tileCountModifier}`"
      type="card"
      :columns="maxColumns"
      test-id="options-grid"
      :model-value="selectedValue"
      :name="sectionName"
      :aria-label="section.name"
      @update:model-value="onSelectValue"
    >
      <VcVariantPicker
        v-for="option in productOptions"
        :key="option.product.id"
        :value="option.product.id"
        is-available
        test-id="product-option"
      >
        <template v-if="hasImages" #prepend>
          <div class="options-tiles__media">
            <VcImage class="options-tiles__image" :src="option.product.imgSrc" alt="" lazy />
          </div>
        </template>

        <template #default>
          {{ option.product.name }}

          <span v-if="getQuantity(option) > 1" class="options-tiles__quantity">
            {{
              $t("shared.catalog.product_details.product_configuration.tiles.quantity", {
                count: getQuantity(option),
              })
            }}
          </span>
        </template>

        <template #description>
          <span v-if="isIncluded(option)" class="options-tiles__price">
            {{ $t("shared.catalog.product_details.product_configuration.tiles.included") }}
          </span>

          <span v-else class="options-tiles__price">
            <span class="options-tiles__plus">+</span>

            <VcProductPrice single-line :actual-price="getActualPrice(option)" :list-price="getListPrice(option)" />
          </span>
        </template>

        <template v-if="getDiscount(option)" #corner>
          <VcBadge color="danger" size="xs" rounded nowrap>
            {{ $t("shared.catalog.discount_badge.off", { discount: getDiscount(option) }) }}
          </VcBadge>
        </template>
      </VcVariantPicker>

      <VcVariantPicker v-if="isOptional" :value="NONE_VALUE" is-available test-id="none-option">
        {{ noneLabel }}
      </VcVariantPicker>
    </VcVariantPickerGroup>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { ConfigurationLineItemType, ConfigurationSectionType, Product } from "@/core/api/graphql/types";
import type { DeepReadonly } from "vue";

interface IProps {
  section: DeepReadonly<ConfigurationSectionType>;
  /** Id of the selected option product; unset means no product is selected. */
  modelValue?: string;
  /** Native radio group name; the accessible name of the group is the section name. */
  sectionName: string;
}

interface IEmits {
  /** `undefined` is "None". */
  (e: "select", productId: string | undefined): void;
}

type ProductOptionType = DeepReadonly<ConfigurationLineItemType> & { product: DeepReadonly<Product> };

const emit = defineEmits<IEmits>();
const props = defineProps<IProps>();

const NONE_VALUE = "none";
const MIN_DISCOUNT_FRACTION = 0.05;
const MAX_COLUMNS = 3;

const { t } = useI18n();

const noneLabel = computed(() => t("shared.catalog.product_details.product_configuration.none"));
const isOptional = computed(() => !props.section.isRequired);

const productOptions = computed(() =>
  (props.section.options ?? []).filter((option): option is ProductOptionType => !!option?.product),
);

const hasImages = computed(() => productOptions.value.some((option) => !!option.product.imgSrc));

const isShortList = computed(() => {
  const labels = [...productOptions.value.map(getLabel), ...(isOptional.value ? [noneLabel.value] : [])];

  // A text picker is told apart by its text, so equal texts need tiles.
  return (
    productOptions.value.length > 0 &&
    new Set(labels).size === labels.length &&
    productOptions.value.every((option) => !option.product.imgSrc && isIncluded(option))
  );
});

const tileCount = computed(() => productOptions.value.length + (isOptional.value ? 1 : 0));

const maxColumns = computed<1 | 2 | 3>(() => Math.min(Math.max(tileCount.value, 1), MAX_COLUMNS) as 1 | 2 | 3);

const tileCountModifier = computed(() => (tileCount.value > MAX_COLUMNS ? "many" : `count-${tileCount.value}`));

const selectedValue = computed(() => props.modelValue ?? (isOptional.value ? NONE_VALUE : ""));

const selectedLabel = computed(() => {
  const selectedOption = productOptions.value.find((option) => option.product.id === props.modelValue);

  if (selectedOption) {
    return getLabel(selectedOption);
  }

  return isOptional.value && props.modelValue === undefined ? noneLabel.value : "";
});

function getQuantity(option: ProductOptionType): number {
  return option.quantity ?? 1;
}

function getLabel(option: ProductOptionType): string {
  return getQuantity(option) > 1
    ? t("shared.catalog.product_details.product_configuration.tiles.name_with_quantity", {
        name: option.product.name,
        count: getQuantity(option),
      })
    : option.product.name;
}

function getActualPrice(option: ProductOptionType) {
  return option.extendedPrice ?? option.salePrice ?? undefined;
}

// The backend gives the list price of one piece only, so a set shows no struck-through price.
function getListPrice(option: ProductOptionType) {
  return getQuantity(option) > 1 ? undefined : (option.listPrice ?? undefined);
}

function isIncluded(option: ProductOptionType): boolean {
  return !getActualPrice(option)?.amount;
}

function getDiscount(option: ProductOptionType): string | undefined {
  const listAmount = option.listPrice?.amount ?? 0;
  const saleAmount = option.salePrice?.amount ?? 0;
  const fraction = listAmount > 0 ? (listAmount - saleAmount) / listAmount : 0;

  return fraction >= MIN_DISCOUNT_FRACTION ? `${Math.round(fraction * 100)}%` : undefined;
}

function select(productId: string | undefined): void {
  if (productId !== props.modelValue) {
    emit("select", productId);
  }
}

function onSelectValue(value: string | string[]): void {
  const productId = Array.isArray(value) ? value[0] : value;

  select(productId === NONE_VALUE ? undefined : productId);
}

function onSelectLabel(value: string | string[]): void {
  const label = Array.isArray(value) ? value[0] : value;

  select(productOptions.value.find((option) => getLabel(option) === label)?.product.id);
}
</script>

<style lang="scss">
// A fourth column only pays off on a monitor wider than Full HD.
$wide-screen: 1920px;

.options-tiles {
  @apply @container;

  // The tiles of a section share the row evenly: one fills it, two take a half each, three a third each,
  // and more than three wrap into rows of three (four on a wide monitor). A narrow section has fewer columns.
  &__group {
    --vc-variant-picker-group-gap: theme("spacing.4");

    @apply grid-cols-1;

    &--count-2,
    &--count-3,
    &--many {
      @container (width >= theme("containers.md")) {
        @apply grid-cols-2;
      }
    }

    &--count-3,
    &--many {
      @container (width >= theme("containers.xl")) {
        @apply grid-cols-3;
      }
    }

    &--many {
      @media (width > #{$wide-screen}) {
        @apply grid-cols-4;
      }
    }
  }

  &__media {
    @apply flex-none size-18 overflow-hidden rounded-[--vc-radius] border border-neutral-200 bg-additional-50;

    --vc-image-object-fit: cover;
  }

  &__image {
    @apply size-full;
  }

  &__quantity {
    @apply font-normal text-neutral-600 whitespace-nowrap;
  }

  &__price {
    @apply flex items-baseline;
  }

  &__plus {
    @apply font-bold;
  }
}
</style>
