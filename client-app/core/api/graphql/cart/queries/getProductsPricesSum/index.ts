import { useQuery } from "@vue/apollo-composable";
import { computed, toValue } from "vue";
import { SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT } from "@/core/api/graphql/consts";
import { GetProductsPricesSumDocument } from "@/core/api/graphql/types";
import { globals } from "@/core/globals";
import type { InputPricesSumItemType } from "@/core/api/graphql/types";
import type { MaybeRefOrGetter } from "vue";

const DEBOUNCE_IN_MS = 300;

export function useGetProductsPricesSumQuery(items: MaybeRefOrGetter<InputPricesSumItemType[]>) {
  return useQuery(
    GetProductsPricesSumDocument,
    computed(() => ({
      storeId: globals.storeId,
      currencyCode: globals.currencyCode,
      cultureName: globals.cultureName,
      items: toValue(items),
    })),
    computed(() => ({
      enabled: toValue(items).length > 0,
      fetchPolicy: "network-only" as const,
      keepPreviousResult: true,
      debounce: DEBOUNCE_IN_MS,
      context: SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT,
    })),
  );
}
