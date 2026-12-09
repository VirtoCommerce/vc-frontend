<template>
  <VcWidgetSkeleton v-if="loading" size="xs" class="category-selector">
    <div v-for="i in 6" :key="i" />
  </VcWidgetSkeleton>

  <div v-else-if="!!parentCategory || subcategories.length" class="category-selector">
    <!--
      One list in two shapes, and each design shows one of them. The nested shape puts the way up in the widget's
      header and the children under the current category; the flat shape titles the widget and lists the way up, the
      current category and the children as rows of one list.
    -->
    <VcWidget size="xs" class="category-selector__nested">
      <template v-if="parentRoute" #header>
        <router-link :to="parentRoute" class="category-selector__parent">
          <VcIcon class="category-selector__up-icon" name="chevron-left" size="xs" />

          <span class="category-selector__parent-name">
            {{ parentCategory?.name }}
          </span>
        </router-link>
      </template>

      <template v-if="subcategories.length" #default>
        <div class="category-selector__current">
          {{ currentName }}
        </div>

        <div class="category-selector__children">
          <router-link
            v-for="item in subcategories"
            :key="item.id"
            :to="subcategoriesRoutes[item.id]"
            class="category-selector__child"
          >
            <span class="category-selector__name">{{ item.name }}</span>

            <VcBadge
              v-if="item.facet?.count"
              class="category-selector__count"
              variant="outline"
              size="xs"
              rounded
              color="secondary"
            >
              {{ $n(item.facet.count, "decimal") }}
            </VcBadge>
          </router-link>
        </div>
      </template>
    </VcWidget>

    <VcWidget :title="$t('shared.layout.search_dropdown.categories_label')" size="xs" class="category-selector__flat">
      <nav class="category-selector__list">
        <router-link v-if="parentRoute" :to="parentRoute" class="category-selector__item category-selector__item--up">
          <VcIcon class="category-selector__up-icon" name="chevron-left" size="xs" />

          <span class="category-selector__name">{{ parentCategory?.name }}</span>
        </router-link>

        <span class="category-selector__item category-selector__item--active" aria-current="page">
          <span class="category-selector__name">{{ currentName }}</span>
        </span>

        <router-link
          v-for="item in subcategories"
          :key="item.id"
          :to="subcategoriesRoutes[item.id]"
          class="category-selector__item category-selector__item--child"
        >
          <span class="category-selector__name">{{ item.name }}</span>

          <VcBadge
            v-if="item.facet?.count"
            class="category-selector__count"
            variant="outline"
            size="xs"
            rounded
            color="secondary"
          >
            {{ $n(item.facet.count, "decimal") }}
          </VcBadge>
        </router-link>
      </nav>
    </VcWidget>
  </div>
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

const currentName = computed(() => {
  if (objectType.value === "Category") {
    return props.category?.name;
  }

  if (objectType.value === "Catalog") {
    return seoInfo.value?.pageTitle;
  }

  return undefined;
});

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

const parentRoute = computed(() => {
  if (!parentCategory.value) {
    return undefined;
  }

  return getCategoryRoute(parentCategory.value, locationQuery.value, catalogBasePath.value);
});

function getFacet(category: CategoryType) {
  return props.categoryFacets?.find((el) => {
    return el.label.toLowerCase() === category.name.toLowerCase();
  });
}
</script>

<style lang="scss">
@use "@/ui-kit/styles/focus-ring" as *;

.category-selector {
  // The nested shape is the default; a design that draws the flat one hides the nested one and shows this.
  &__flat {
    @apply hidden;
  }

  &__parent {
    @apply -mx-2 flex grow items-center gap-1.5 rounded-sm px-2 py-1 text-sm;

    &:hover {
      @apply bg-neutral-50;
    }
  }

  &__up-icon {
    --vc-icon-color: theme("colors.primary.500");
  }

  &__parent-name {
    @apply font-bold;
  }

  &__current {
    @apply -mt-1 mb-0.5 py-0.5 text-xs font-black uppercase text-neutral-900;
  }

  &__children {
    @apply flex flex-col ps-4;
  }

  &__child {
    @apply -mx-2 mt-0.5 flex items-center gap-1 rounded-sm px-2 py-0.5 text-sm transition-colors;

    &:hover {
      @apply bg-neutral-50;
    }
  }

  &__list {
    @apply flex flex-col;
  }

  // A row's fill reaches 10px past the names, so the names keep the title's vertical.
  &__item {
    @apply -mx-2.5 flex min-h-9 items-center gap-1.5 rounded-md px-2.5 py-2 text-sm/[1.35] transition-colors;

    &:focus-visible {
      @include focus-ring(true);
    }

    &--up:hover,
    &--child:hover {
      @apply bg-neutral-50;
    }

    &--active {
      @apply font-bold;
    }
  }

  &__name {
    @apply line-clamp-2 [word-break:break-word];
  }

  &__count {
    @apply ms-auto;
  }
}
</style>
