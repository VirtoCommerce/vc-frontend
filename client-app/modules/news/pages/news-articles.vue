<template>
  <VcContainer class="news-articles">
    <VcTypography tag="h1" class="news-articles__title">
      {{ $t("news.list.title") }}
    </VcTypography>

    <div class="news-articles__filter">
      <div class="news-articles__filter-tags">
        <template v-for="newsArticleTag in newsArticleTags" :key="newsArticleTag">
          <VcChip
            color="secondary"
            :variant="searchTag == newsArticleTag ? 'solid' : 'outline-dark'"
            class="news-articles__filter-tag"
            clickable
            @click="toggleTag(newsArticleTag)"
          >
            {{ newsArticleTag }}
          </VcChip>
        </template>

        <VcChip
          v-if="authorId"
          color="secondary"
          variant="solid"
          class="news-articles__filter-tag"
          clickable
          @click="removeAuthorFilter()"
        >
          {{ $t("news.list.written-by") }} {{ newsArticleAuthorName }}
        </VcChip>
      </div>

      <VcInput
        v-model="searchKeyword"
        maxlength="64"
        clearable
        class="news-articles__filter-keyword"
        :disabled="loading"
        :placeholder="$t('news.list.search-placeholder')"
        @keydown.enter="applyKeyword"
        @clear="resetKeyword"
      >
        <template #append>
          <VcButton :disabled="loading" icon="search" icon-size="1.25rem" @click="applyKeyword" />
        </template>
      </VcInput>
    </div>

    <VcEmptyView
      v-if="!loading && !newsArticles?.length"
      :variant="hasSearchOrFilters ? 'search' : 'empty'"
      icon="documents"
      :text="
        hasSearchOrFilters ? $t('news.list.empty_states.no_results.title') : $t('news.list.empty_states.no_data.title')
      "
      :description="
        hasSearchOrFilters
          ? $t('news.list.empty_states.no_results.description')
          : $t('news.list.empty_states.no_data.description')
      "
    >
      <template v-if="hasSearchOrFilters" #button>
        <VcButton variant="outline" color="secondary" prepend-icon="reset" @click="resetFilters">
          {{ $t("common.buttons.reset_filters") }}
        </VcButton>
      </template>
    </VcEmptyView>

    <div v-else>
      <div v-if="loading" class="news-articles__grid">
        <VcWidgetSkeleton v-for="i in ARTICLES_PER_PAGE" :key="i">
          <div v-for="line in 8" :key="line" />
        </VcWidgetSkeleton>
      </div>

      <div v-if="!loading && newsArticles?.length" class="news-articles__grid">
        <NewsArticlePreview
          v-for="item in newsArticles"
          :key="item.id"
          :news-article="item"
          @article:click="openArticle($event)"
          @tag:click="applyTag($event)"
        />
      </div>
    </div>

    <VcPagination
      v-if="searchPages > 1"
      v-model:page="searchPage"
      class="news-articles__pagination"
      :pages="Math.min(searchPages, ARTICLES_MAX_PAGES)"
      @update:page="changeSearchPage"
    />
  </VcContainer>
</template>

<script lang="ts" setup>
import { ref, toRef, onMounted, computed } from "vue";
import { useRouter } from "vue-router";
import { useModuleSettings } from "@/core/composables/useModuleSettings";
import { getNewsArticleAuthor } from "../api/graphql/queries/newsArticleAuthor";
import { getNewsArticleTags } from "../api/graphql/queries/newsArticleTags";
import { getNewsArticles } from "../api/graphql/queries/newsArticles";
import {
  MODULE_ID,
  USE_NEWS_PREFIX_IN_LINKS,
  ARTICLES_PER_PAGE,
  ARTICLES_MAX_PAGES,
  ARTICLE_TAGS_MAX,
} from "../constants";
import { ROUTES } from "../routes/constants";
import type { NewsArticleContent } from "../api/graphql/types";
import NewsArticlePreview from "@/modules/news/components/news-article-preview.vue";

interface IProps {
  tag?: string;
  authorId?: string;
}

const props = defineProps<IProps>();
const tag = toRef(props, "tag");
const authorId = toRef(props, "authorId");

const newsArticlesLoading = ref(false);
const newsArticleOptionsLoading = ref(false);

const searchKeyword = ref("");
// The keyword of the last search; `searchKeyword` follows the input while the user types.
const appliedKeyword = ref("");
const searchAuthorId = ref(authorId.value);
const searchTag = ref(tag.value);
const searchPage = ref(1);
const searchPages = ref(1);
const newsArticles = ref<NewsArticleContent[]>([]);

const newsArticleTags = ref<string[]>([]);

const newsArticleAuthorName = ref<string>("");

const loading = computed(() => newsArticlesLoading.value || newsArticleOptionsLoading.value);
const hasSearchOrFilters = computed(() => !!(appliedKeyword.value || searchTag.value || searchAuthorId.value));

const router = useRouter();

async function applyKeyword() {
  searchPage.value = 1;
  await fetchNewsArticles();
}

async function resetKeyword() {
  searchKeyword.value = "";
  searchPage.value = 1;
  await fetchNewsArticles();
}

async function applyTag(tagToApply: string) {
  searchTag.value = tagToApply;
  searchPage.value = 1;
  applyRoute();
  await fetchNewsArticles();
}

async function toggleTag(tagToToggle: string) {
  if (searchTag.value == tagToToggle) {
    searchTag.value = "";
  } else {
    searchTag.value = tagToToggle;
  }
  searchPage.value = 1;
  applyRoute();
  await fetchNewsArticles();
}

async function resetFilters() {
  searchKeyword.value = "";
  searchTag.value = "";
  searchAuthorId.value = "";
  searchPage.value = 1;
  applyRoute();
  await fetchNewsArticles();
}

async function removeAuthorFilter() {
  searchAuthorId.value = "";
  searchPage.value = 1;
  applyRoute();
  await fetchNewsArticles();
}

function applyRoute() {
  if (searchAuthorId.value) {
    if (searchTag.value) {
      void router.replace({
        name: ROUTES.ARTICLES_BY_AUTHOR.NAME,
        params: { authorId: searchAuthorId.value, tag: searchTag.value },
      });
    } else {
      void router.replace({ name: ROUTES.ARTICLES_BY_AUTHOR.NAME, params: { authorId: searchAuthorId.value } });
    }
  } else if (searchTag.value) {
    void router.replace({ name: ROUTES.ARTICLES_BY_TAG.NAME, params: { tag: searchTag.value } });
  } else {
    void router.replace({ name: ROUTES.ARTICLES.NAME });
  }
}
const { getSettingValue } = useModuleSettings(MODULE_ID);
const useNewsPrefixInLinks = getSettingValue(USE_NEWS_PREFIX_IN_LINKS);

async function openArticle(newsArticle: NewsArticleContent) {
  if (newsArticle.seoInfo.semanticUrl && newsArticle.seoInfo.semanticUrl != newsArticle.id) {
    const path = useNewsPrefixInLinks
      ? `/${ROUTES.LINK_SEGMENT}/${newsArticle.seoInfo.semanticUrl}`
      : `/${newsArticle.seoInfo.semanticUrl}`;
    await router.push({ path: path });
  } else {
    await router.push({
      name: ROUTES.ARTICLE.NAME,
      params: { articleId: newsArticle.id },
    });
  }
}

async function changeSearchPage(page: number) {
  searchPage.value = page;
  await fetchNewsArticles();
}

const fetchNewsArticleOptions = async () => {
  newsArticleOptionsLoading.value = true;

  const tagsResponse = await getNewsArticleTags();
  newsArticleTags.value = tagsResponse?.slice(0, ARTICLE_TAGS_MAX) ?? [];

  if (searchAuthorId.value) {
    const authorResponse = await getNewsArticleAuthor(searchAuthorId.value);
    newsArticleAuthorName.value = authorResponse?.name ?? "";
  }

  newsArticleOptionsLoading.value = false;
};

const fetchNewsArticles = async () => {
  newsArticlesLoading.value = true;

  const query = {
    keyword: searchKeyword.value,

    authorId: searchAuthorId.value,
    tags: [] as string[],

    first: ARTICLES_PER_PAGE,
    after: String((searchPage.value - 1) * ARTICLES_PER_PAGE),
  };
  if (searchTag.value) {
    query.tags.push(searchTag.value);
  }

  const response = await getNewsArticles(query);
  newsArticles.value = response.items ?? [];
  appliedKeyword.value = query.keyword;

  searchPages.value = Math.ceil((response?.totalCount ?? 0) / ARTICLES_PER_PAGE);

  newsArticlesLoading.value = false;
};

onMounted(async () => {
  await fetchNewsArticles();
  await fetchNewsArticleOptions();
});
</script>

<style lang="scss">
.news-articles {
  &__title {
    @apply mb-5;
  }

  &__filter {
    @apply mb-5;
  }

  &__filter-tags {
    @apply mb-5;
  }

  &__filter-tag {
    @apply me-2 mb-2;
  }

  &__filter-keyword {
    @apply w-full;
  }

  &__pagination {
    @apply mt-5 flex justify-center;
  }

  &__grid {
    @apply grid;

    @media (min-width: theme("screens.xs")) {
      @apply grid-cols-1 gap-2;
    }

    @media (min-width: theme("screens.sm")) {
      @apply grid-cols-2;
    }

    @media (min-width: theme("screens.md")) {
      @apply grid-cols-3 gap-3;
    }
  }
}
</style>
