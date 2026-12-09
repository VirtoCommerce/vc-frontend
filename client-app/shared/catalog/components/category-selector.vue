<template>
  <VcWidgetSkeleton v-if="loading" size="xs" class="category-selector">
    <div v-for="i in 6" :key="i" />
  </VcWidgetSkeleton>

  <VcWidget
    v-else-if="!!parentCategory || subcategories.length"
    :title="$t('shared.layout.search_dropdown.categories_label')"
    size="xs"
    class="category-selector"
  >
    <!-- The way up, the category the reader is in, then what lies inside it. -->
    <ul class="category-selector__list">
      <VcMenuItem
        v-if="parentCategory"
        :to="getCategoryRoute(parentCategory, locationQuery, catalogBasePath)"
        size="sm"
        color="secondary"
        :max-lines="2"
      >
        <template #prepend>
          <VcIcon class="category-selector__up-icon" name="chevron-left" size="xs" />
        </template>

        <span class="category-selector__name">{{ parentCategory.name }}</span>
      </VcMenuItem>

      <VcMenuItem
        v-if="currentName"
        size="sm"
        color="secondary"
        :clickable="false"
        :max-lines="2"
        active
        aria-current="page"
      >
        <span class="category-selector__name">{{ currentName }}</span>
      </VcMenuItem>

      <VcMenuItem
        v-for="item in subcategories"
        :key="item.id"
        :to="subcategoriesRoutes[item.id]"
        size="sm"
        color="secondary"
        :max-lines="2"
      >
        <span class="category-selector__name">{{ item.name }}</span>

        <template v-if="item.facet?.count" #append>
          <VcBadge variant="outline" size="xs" rounded color="secondary">
            {{ $n(item.facet.count, "decimal") }}
          </VcBadge>
        </template>
      </VcMenuItem>
    </ul>
  </VcWidget>
</template>

<script setup lang="ts">
import { pickBy } from "lodash-es";
import { computed, toValue } from "vue";
import { useRoute } from "vue-router";
import { useCategoriesRoutes, useRouteQueryParam } from "@/core/composables";
import { QueryParamName } from "@/core/enums";
import { getCategoryRoute } from "@/core/utilities";
import { useCatalogBasePath } from "@/shared/catalog/composables/useCatalogBasePath";
import { useSlugInfo } from "@/shared/common/composables/useSlugInfo";
import type { Category } from "@/core/api/graphql/types";
import type { FacetValueItemType } from "@/core/types";

type CategoryType = Pick<Category, "name" | "parent" | "id" | "slug"> & { childCategories: CategoryType[] } & {
  facet?: FacetType;
};
type FacetType = Pick<FacetValueItemType, "label" | "count">;

interface IProps {
  category?: CategoryType | null;
  loading?: boolean;
  categoryFacets?: FacetType[];
}

const props = defineProps<IProps>();

const route = useRoute();
const { objectType, seoInfo } = useSlugInfo(route.path.slice(1));

const parentCategory = computed<CategoryType | undefined>(() => props.category?.parent);
const currentName = computed<string | undefined>(() => {
  if (objectType.value === "Category") {
    return props.category?.name;
  }

  if (objectType.value === "Catalog") {
    return seoInfo.value?.pageTitle;
  }

  return undefined;
});
const subcategories = computed<CategoryType[]>(
  () =>
    props.category?.childCategories
      .map((el) => {
        return {
          ...el,
          facet: getFacet(el),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name)) || [],
);

const searchParam = useRouteQueryParam<string>(QueryParamName.SearchPhrase);
const facetsParam = useRouteQueryParam<string>(QueryParamName.Facets);
const sortParam = useRouteQueryParam<string>(QueryParamName.Sort);

const locationQuery = computed(() => {
  const hasToKeepQuery = !!searchParam.value;

  if (!hasToKeepQuery) {
    return {};
  }

  return pickBy(
    {
      [QueryParamName.SearchPhrase]: toValue(searchParam),
      [QueryParamName.Facets]: toValue(facetsParam),
      [QueryParamName.Sort]: toValue(sortParam),
    },
    (value) => !!value,
  );
});

const catalogBasePath = useCatalogBasePath();
const subcategoriesRoutes = useCategoriesRoutes(subcategories, locationQuery, catalogBasePath);

function getFacet(category: CategoryType) {
  return props.categoryFacets?.find((el) => {
    return el.label.toLowerCase() === category.name.toLowerCase();
  });
}
</script>

<style lang="scss">
.category-selector {
  &__up-icon {
    --vc-icon-color: theme("colors.primary.500");
  }

  // VcMenuItem breaks at any character; a name wraps at spaces and splits a word only if it can't fit.
  &__name {
    @apply break-normal;

    overflow-wrap: anywhere;
  }
}
</style>
