import { useQuery } from "@vue/apollo-composable";
import { computed, toValue } from "vue";
import { GetPurchasedProductsDocument } from "@/core/api/graphql/types";
import { globals } from "@/core/globals";
import type { GetPurchasedProductsQueryVariables } from "@/core/api/graphql/types";
import type { DefaultContext } from "@apollo/client/core";
import type { MaybeRefOrGetter } from "vue";

export type PurchasedProductsVariablesType = Omit<
  GetPurchasedProductsQueryVariables,
  "storeId" | "currencyCode" | "cultureName"
>;

export function useGetPurchasedProductsQuery(
  variables: MaybeRefOrGetter<PurchasedProductsVariablesType>,
  enabled: MaybeRefOrGetter<boolean> = true,
  context?: DefaultContext,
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
      enabled: toValue(enabled),
      context,
      fetchPolicy: "cache-and-network",
      keepPreviousResult: true,
    })),
  );
}
