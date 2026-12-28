<template>
  <ProductTitledBlock
    v-if="showPropertiesBlock"
    :title="model.title || $t('shared.catalog.product_details.technical_specs_block_title')"
    icon="adjustments"
    class="properties"
  >
    <template #after>
      <VcButton
        v-if="groupedProperties.length > 1"
        color="secondary"
        size="xs"
        variant="outline"
        @click="toggleWidgets"
      >
        {{ allExpanded ? $t("common.buttons.show_less") : $t("common.buttons.expand_all") }}
      </VcButton>
    </template>

    <div v-if="properties.length" class="properties__groups">
      <VcWidget
        v-for="(item, index) in groupedProperties"
        :key="index"
        size="xs"
        collapsible
        :collapsed="!isPrinting && collapsedStates[index]"
        :shadow="false"
        @toggle-collapse="($event) => (collapsedStates[index] = $event)"
      >
        <template v-if="item.group" #title>
          <span class="normal-case">
            {{ item.group?.name }}
          </span>
        </template>

        <div class="properties__group">
          <VcCollapsibleContent :max-height="groupedProperties.length === 1 ? '18.75rem' : 'none'">
            <div v-for="property in item.properties" :key="property.id" class="properties__prop">
              <div class="properties__label">
                {{ property.label }}
              </div>

              <div class="properties__value">
                <span v-if="isHTML(property)">
                  <VcMarkdownRender :src="String(property.value)" />
                </span>

                <span v-else-if="isBrand(property)">
                  <a :href="`/${brand?.permalink}`" class="text-[--link-color] hover:text-[--link-hover-color]">
                    {{ property.value }}
                  </a>
                </span>

                <span v-else>
                  {{ property.value }}
                </span>
              </div>
            </div>
          </VcCollapsibleContent>
        </div>
      </VcWidget>
    </div>
  </ProductTitledBlock>
</template>

<script setup lang="ts">
import { useEventListener } from "@vueuse/core";
import { computed, ref, onMounted } from "vue";
import { PropertyType, PropertyValueTypes } from "@/core/api/graphql/types";
import { getPropertiesGroupedByName, getGroupedAndSortedProperties } from "@/core/utilities";
import { ProductTitledBlock } from "@/shared/catalog";
import { PRODUCT_VARIATIONS_LAYOUT_PROPERTY_NAME } from "@/shared/catalog/constants/product";
import type { Product, Property } from "@/core/api/graphql/types";

interface IProps {
  product: Product;
  model: {
    title?: string;
    hidden?: boolean;
  };
}

const props = defineProps<IProps>();

const collapsedStates = ref<boolean[]>([]);

// Every group prints its rows, whichever ones are open on screen.
const isPrinting = ref(false);
useEventListener("beforeprint", () => {
  isPrinting.value = true;
});
useEventListener("afterprint", () => {
  isPrinting.value = false;
});

const properties = computed(() =>
  Object.values(getPropertiesGroupedByName(props.product.properties ?? [], PropertyType.Product)).filter(
    (property) => property.name !== PRODUCT_VARIATIONS_LAYOUT_PROPERTY_NAME,
  ),
);

const groupedProperties = computed(() => getGroupedAndSortedProperties(properties.value));
const showPropertiesBlock = computed(() => !props.model.hidden && properties.value.length);

const allExpanded = computed(() => collapsedStates.value.every((val) => val === false));

const brand = computed(() => props.product.brand);

function toggleWidgets() {
  if (!allExpanded.value) {
    collapsedStates.value = groupedProperties.value.map(() => false);
  } else {
    collapsedStates.value = groupedProperties.value.map((_, index) => index !== 0);
  }
}

function initCollapsedStates() {
  collapsedStates.value = groupedProperties.value.map((_, index) => index !== 0);
}

function isHTML(property: Property): boolean {
  return property.propertyValueType === PropertyValueTypes.Html;
}

function isBrand(property: Property): boolean {
  return !!brand.value && property.name.toLowerCase() === brand.value.brandPropertyName?.toLowerCase();
}

onMounted(() => {
  initCollapsedStates();
});
</script>

<style lang="scss">
.properties {
  &__groups {
    @apply space-y-3;
  }

  &__prop {
    @apply flex items-stretch text-sm rounded even:bg-neutral-100;

    // Hairline rows on paper: fills drop with background graphics off.
    @media print {
      @apply rounded-none even:bg-transparent border-b border-neutral-200 text-xs break-inside-avoid;
    }
  }

  &__label {
    @apply flex-none w-32 py-2.5 ps-2 text-neutral-600 break-words;

    @media print {
      @apply py-1 ps-0;
    }
  }

  &__value {
    @apply grow py-2.5 px-2 text-neutral-950;

    word-break: break-word;

    @media print {
      @apply py-1;
    }
  }
}
</style>
