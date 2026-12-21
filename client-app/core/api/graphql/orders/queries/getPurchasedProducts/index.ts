import { useQuery } from "@vue/apollo-composable";
import { computed, toValue } from "vue";
import { SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT } from "@/core/api/graphql/consts";
import { GetPurchasedProductsDocument } from "@/core/api/graphql/types";
import { globals } from "@/core/globals";
import type { GetPurchasedProductsQueryVariables } from "@/core/api/graphql/types";
import type { MaybeRefOrGetter } from "vue";

export type PurchasedProductsVariablesType = Omit<
  GetPurchasedProductsQueryVariables,
  "storeId" | "currencyCode" | "cultureName"
>;

export function useGetPurchasedProductsQuery(
  variables: MaybeRefOrGetter<PurchasedProductsVariablesType>,
  isEnabled: MaybeRefOrGetter<boolean>,
) {
  return useQuery(
    GetPurchasedProductsDocument,
    computed(() => ({
      ...toValue(variables),
      storeId: globals.storeId,
      currencyCode: globals.currencyCode,
      cultureName: globals.cultureName,
    })),
    computed(() => ({
      enabled: toValue(isEnabled),
      context: SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT,
      fetchPolicy: "cache-and-network",
      keepPreviousResult: true,
    })),
  );
}
