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
      :class="tileCountModifier && `options-tiles__group--${tileCountModifier}`"
      type="card"
      :columns="maxColumns"
      test-id="options-grid"
      :model-value="selectedValue"
      :name="sectionName"
      :aria-label="section.name"
      @update:model-value="onSelectValue"
    >
      <VcVariantPicker v-for="tile in tiles" :key="tile.id" :value="tile.id" is-available test-id="product-option">
        <template v-if="hasImages" #prepend>
          <div class="options-tiles__media">
            <VcImage class="options-tiles__image" :src="tile.imgSrc" alt="" size-suffix="md" lazy />
          </div>
        </template>

        <template #default>
          {{ tile.name }}

          <span v-if="tile.quantity > 1" class="options-tiles__quantity">
            {{
              $t("shared.catalog.product_details.product_configuration.option_price.quantity", {
                count: tile.quantity,
              })
            }}
          </span>
        </template>

        <template #description>
          <span v-if="tile.isIncluded" class="options-tiles__price">
            {{ $t("shared.catalog.product_details.product_configuration.option_price.included") }}
          </span>

          <i18n-t
            v-else
            keypath="shared.catalog.product_details.product_configuration.option_price.extra_price"
            tag="span"
            scope="global"
            class="options-tiles__price"
          >
            <template #price>
              <VcProductPrice single-line :actual-price="tile.actualPrice" :list-price="tile.listPrice" />
            </template>
          </i18n-t>
        </template>

        <template v-if="tile.discount" #corner>
          <VcBadge color="danger" size="xs" rounded nowrap>
            {{ $t("shared.catalog.discount_badge.off", { discount: tile.discount }) }}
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
import {
  getOptionActualPrice,
  getOptionListPrice,
  getOptionQuantity,
  isOptionIncluded,
} from "../../utilities/configurationOptions";
import { formatDiscountPercent } from "../../utilities/discount";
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

interface ITile {
  id: string;
  name: string;
  imgSrc?: string;
  quantity: number;
  isIncluded: boolean;
  actualPrice: ReturnType<typeof getOptionActualPrice>;
  listPrice: ReturnType<typeof getOptionListPrice>;
  discount?: string;
}

const emit = defineEmits<IEmits>();
const props = defineProps<IProps>();

const NONE_VALUE = "none";
const MAX_COLUMNS = 3;

const { t } = useI18n();

const noneLabel = computed(() => t("shared.catalog.product_details.product_configuration.none"));
const isOptional = computed(() => !props.section.isRequired);

const productOptions = computed(() =>
  (props.section.options ?? []).filter((option): option is ProductOptionType => !!option?.product),
);

const tiles = computed<ITile[]>(() =>
  productOptions.value.map((option) => ({
    id: option.product.id,
    name: option.product.name,
    imgSrc: option.product.imgSrc ?? undefined,
    quantity: getOptionQuantity(option),
    isIncluded: isOptionIncluded(option),
    actualPrice: getOptionActualPrice(option),
    listPrice: getOptionListPrice(option),
    discount: getDiscount(option),
  })),
);

const hasImages = computed(() => productOptions.value.some((option) => !!option.product.imgSrc));

const isShortList = computed(() => {
  const labels = [...productOptions.value.map(getLabel), ...(isOptional.value ? [noneLabel.value] : [])];

  // A text picker is told apart by its text, so equal texts need tiles.
  return (
    productOptions.value.length > 0 &&
    new Set(labels).size === labels.length &&
    productOptions.value.every((option) => !option.product.imgSrc && isOptionIncluded(option))
  );
});

const tileCount = computed(() => productOptions.value.length + (isOptional.value ? 1 : 0));

const maxColumns = computed<1 | 2 | 3>(() => Math.min(Math.max(tileCount.value, 1), MAX_COLUMNS) as 1 | 2 | 3);

const tileCountModifier = computed(() => {
  if (tileCount.value > MAX_COLUMNS) {
    return "many";
  }

  return tileCount.value > 1 ? `count-${tileCount.value}` : undefined;
});

const selectedValue = computed(() => props.modelValue ?? (isOptional.value ? NONE_VALUE : ""));

const selectedLabel = computed(() => {
  const selectedOption = productOptions.value.find((option) => option.product.id === props.modelValue);

  if (selectedOption) {
    return getLabel(selectedOption);
  }

  return isOptional.value && props.modelValue === undefined ? noneLabel.value : "";
});

function getLabel(option: ProductOptionType): string {
  return getOptionQuantity(option) > 1
    ? t("shared.catalog.product_details.product_configuration.tiles.name_with_quantity", {
        name: option.product.name,
        count: getOptionQuantity(option),
      })
    : option.product.name;
}

function getDiscount(option: ProductOptionType): string | undefined {
  const listAmount = option.listPrice?.amount ?? 0;
  const saleAmount = option.salePrice?.amount ?? 0;
  const fraction = listAmount > 0 ? (listAmount - saleAmount) / listAmount : 0;

  return formatDiscountPercent(fraction);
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
.options-tiles {
  @apply @container;

  // The tiles of a section share the row evenly: one fills it, two take a half each, three a third each,
  // and more than three wrap into rows of three, or of four in a section so wide that four tiles are as wide as three
  // on a standard page. A narrow section has fewer columns.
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
      @container (width >= theme("containers.7xl")) {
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
}
</style>
