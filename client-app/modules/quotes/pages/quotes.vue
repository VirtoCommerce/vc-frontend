<template>
  <div class="quotes">
    <!-- Title block -->
    <div class="quotes__header">
      <VcTypography tag="h1">
        {{ $t("quotes.title") }}
      </VcTypography>

      <VcButton size="sm" variant="outline" prepend-icon="plus" @click="requestQuote">
        <span class="quotes__request-text quotes__request-text--wide">{{ $t("quotes.request_quote_button") }}</span>

        <span class="quotes__request-text quotes__request-text--narrow">{{ $t("quotes.request_quote_button") }}</span>
      </VcButton>
    </div>

    <VcInput
      v-model="keyword"
      :disabled="fetching"
      :placeholder="$t('quotes.search_placeholder')"
      clearable
      maxlength="64"
      class="quotes__search"
      @keydown.enter="applyKeyword"
      @clear="resetKeyword"
    >
      <template #append>
        <VcButton
          :aria-label="$t('quotes.search_quote_requests')"
          :disabled="fetching"
          icon="search"
          icon-size="1.25rem"
          @click="applyKeyword"
        />
      </template>
    </VcInput>

    <!-- Empty view -->
    <VcEmptyView
      v-if="!fetching && !quotes.length"
      :text="$t(appliedKeyword ? 'quotes.empty_states.no_results.title' : 'quotes.empty_states.no_data.title')"
      :description="
        $t(appliedKeyword ? 'quotes.empty_states.no_results.description' : 'quotes.empty_states.no_data.description')
      "
      :variant="appliedKeyword ? 'search' : 'empty'"
      icon="quotes"
    >
      <template #button>
        <VcButton v-if="appliedKeyword" variant="outline" color="secondary" prepend-icon="reset" @click="resetKeyword">
          {{ $t("quotes.buttons.reset_search") }}
        </VcButton>
      </template>
    </VcEmptyView>

    <!-- Content block -->
    <VcWidget v-else size="lg">
      <template #default-container>
        <VcTable
          :loading="fetching"
          :columns="columns"
          :sort="sort"
          :items="quotes"
          :pages="pages"
          :page="page"
          :description="$t('quotes.meta.table_description')"
          @item-click="goToQuoteDetails"
          @header-click="applySorting"
          @page-changed="changePage"
        >
          <template #mobile-item="itemData">
            <button
              type="button"
              class="quotes__card"
              tabindex="0"
              @click="goToQuoteDetails(itemData.item)"
              @keyup.enter="goToQuoteDetails(itemData.item)"
            >
              <div class="quotes__field">
                <span class="quotes__label">
                  {{ $t("quotes.quote_number_label") }}
                </span>

                <span class="quotes__number">
                  {{ itemData.item.number }}
                </span>
              </div>

              <div class="quotes__field quotes__field--status">
                <QuoteStatus :status="itemData.item.status" />
              </div>

              <div class="quotes__field">
                <span class="quotes__label">
                  {{ $t("quotes.date_label") }}
                </span>

                <span class="quotes__value">
                  {{ $d(itemData.item?.createdDate) }}
                </span>
              </div>

              <div class="quotes__field">
                <span class="quotes__label">
                  {{ $t("quotes.total_label") }}
                </span>

                <span class="quotes__value quotes__value--strong">
                  {{ itemData.item.totals?.grandTotalInclTax?.formattedAmount }}
                </span>
              </div>
            </button>
          </template>

          <template #desktop-body>
            <tr
              v-for="quote in quotes"
              :key="quote.id"
              class="quotes__row"
              tabindex="0"
              @click="goToQuoteDetails(quote)"
              @keydown.enter.prevent="goToQuoteDetails(quote)"
              @keydown.space.prevent="goToQuoteDetails(quote)"
            >
              <td class="quotes__cell">
                {{ quote.number }}
              </td>

              <td class="quotes__cell">
                {{ $d(quote.createdDate) }}
              </td>

              <td class="quotes__status-cell">
                <QuoteStatus :status="quote.status" class="quotes__status" />
              </td>

              <td class="quotes__cell quotes__cell--total">
                {{ quote.totals?.grandTotalInclTax?.formattedAmount }}
              </td>
            </tr>
          </template>
        </VcTable>
      </template>
    </VcWidget>
  </div>
</template>

<script setup lang="ts">
import { useMutation } from "@vue/apollo-composable";
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { useRouteQueryParam, usePageHead, useBrowserTarget } from "@/core/composables";
import { BrowserTargetType, QueryParamName } from "@/core/enums";
import { globals } from "@/core/globals";
import { Sort } from "@/core/types";
import { CreateQuoteDocument } from "../api/graphql/types";
import QuoteStatus from "../components/quote-status.vue";
import { useUserQuotes } from "../useUserQuotes";
import type { ISortInfo } from "@/core/types";

const { t } = useI18n();
const router = useRouter();
const { storeId, userId, currencyCode, cultureName } = globals;
usePageHead({
  title: computed(() => t("quotes.meta.title")),
});

const { browserTarget } = useBrowserTarget();

const { quotes, fetching, pages, page, keyword, appliedKeyword, sort, fetchQuotes } = useUserQuotes();
const { mutate: createQuote } = useMutation(CreateQuoteDocument);

const sortQueryParam = useRouteQueryParam<string>(QueryParamName.Sort, {
  defaultValue: "createdDate:desc",
});

const columns = computed<VcTableColumnType[]>(() => [
  {
    id: "number",
    title: t("quotes.quote_number_label"),
    sortable: true,
  },
  {
    id: "createdDate",
    title: t("quotes.date_label"),
    sortable: true,
  },
  {
    id: "status",
    title: t("quotes.status_label"),
    sortable: true,
    classes: "px-3 print:px-1.5",
  },
  {
    id: "total",
    title: t("quotes.total_label"),
    align: "right",
  },
]);

async function changePage(newPage: number): Promise<void> {
  page.value = newPage;
  window.scroll({ top: 0, behavior: "smooth" });
  await fetchQuotes();
}

function goToQuoteDetails(payload: { id: string; status?: string }): void {
  const pathName: string = payload.status === "Draft" ? "EditQuote" : "ViewQuote";
  const quoteRoute = router.resolve({ name: pathName, params: { quoteId: payload.id } });

  if (browserTarget.value === BrowserTargetType.BLANK) {
    window.open(quoteRoute.href, "_blank")!.focus();
  } else {
    window.location.href = quoteRoute.href;
  }
}

async function applyKeyword(): Promise<void> {
  page.value = 1;
  await fetchQuotes();
}

async function resetKeyword(): Promise<void> {
  keyword.value = "";
  page.value = 1;
  await applyKeyword();
}

async function applySorting(sortInfo: ISortInfo): Promise<void> {
  // Workaround. Put Sort in vc-table then delete
  const sortObj = new Sort(sortInfo.column, sortInfo.direction);
  sortQueryParam.value = sortObj.toString();
  sort.value = sortInfo;
  page.value = 1;
  await fetchQuotes();
}

async function requestQuote(): Promise<void> {
  const result = await createQuote({ command: { storeId, userId, currencyCode, cultureName } });
  const quoteId = result?.data?.createQuote?.id;

  await router.push({ name: "EditQuote", params: { quoteId } });
}

watch(
  () => sortQueryParam.value,
  async (value: string) => {
    await applySorting(Sort.fromString(value));
  },
  {
    immediate: true,
  },
);
</script>

<style lang="scss">
.quotes {
  &__header {
    @apply flex items-center justify-between gap-2;
  }

  &__request-text {
    &--wide {
      @apply hidden;

      @media (width >= theme("screens.sm")) {
        @apply inline;
      }
    }

    &--narrow {
      @media (width >= theme("screens.sm")) {
        @apply hidden;
      }
    }
  }

  &__search {
    @apply w-full;
  }

  &__card {
    @apply grid w-full cursor-pointer appearance-none grid-cols-2 items-center gap-y-4 border-b border-neutral-200 p-6 text-left;
  }

  &__field {
    @apply flex flex-col;

    &--status {
      @apply items-end justify-center;
    }
  }

  &__label {
    @apply text-sm text-neutral-400;
  }

  &__number {
    @apply overflow-hidden text-ellipsis pr-4 font-black;
  }

  &__value {
    @apply overflow-hidden text-ellipsis;

    &--strong {
      @apply font-black;
    }
  }

  &__row {
    @apply cursor-pointer;

    &:last-child {
      @apply rounded-b-[--vc-radius];
    }

    &:nth-child(even) {
      @apply bg-neutral-50;
    }

    // After the zebra: a hovered even row takes the hover colour.
    &:hover {
      @apply bg-[var(--vc-table-row-hover-bg-color,var(--color-neutral-200))];
    }
  }

  &__cell {
    @apply overflow-hidden text-ellipsis p-5;

    &--total {
      @apply text-right;
    }
  }

  &__status-cell {
    @apply p-1;
  }

  &__status {
    @apply inline-block;
  }
}
</style>
