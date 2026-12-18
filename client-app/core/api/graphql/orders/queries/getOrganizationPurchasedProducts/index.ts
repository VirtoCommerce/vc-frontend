import { useQuery } from "@vue/apollo-composable";
import { computed, toValue } from "vue";
import { GetOrganizationPurchasedProductsDocument } from "@/core/api/graphql/types";
import { globals } from "@/core/globals";
import type { PurchasedProductsVariablesType } from "../getPurchasedProducts";
import type { DefaultContext } from "@apollo/client/core";
import type { MaybeRefOrGetter } from "vue";

export function useGetOrganizationPurchasedProductsQuery(
  variables: MaybeRefOrGetter<PurchasedProductsVariablesType>,
  enabled: MaybeRefOrGetter<boolean> = true,
  context?: DefaultContext,
) {
  return useQuery(
    GetOrganizationPurchasedProductsDocument,
    computed(() => ({
      ...toValue(variables),
      storeId: globals.storeId,
      currencyCode: globals.currencyCode,
      cultureName: globals.cultureName,
      organizationId: globals.organizationId,
    })),
    computed(() => ({
      enabled: toValue(enabled),
      context,
      fetchPolicy: "cache-and-network",
      keepPreviousResult: true,
    })),
  );
}
