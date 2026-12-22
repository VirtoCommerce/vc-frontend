import { useQuery } from "@vue/apollo-composable";
import { computed, toValue } from "vue";
import { SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT } from "@/core/api/graphql/consts";
import { GetOrganizationPurchasedProductsDocument } from "@/core/api/graphql/types";
import { globals } from "@/core/globals";
import type { PurchasedProductsVariablesType } from "../getPurchasedProducts";
import type { MaybeRefOrGetter } from "vue";

export function useGetOrganizationPurchasedProductsQuery(
  variables: MaybeRefOrGetter<PurchasedProductsVariablesType>,
  isEnabled: MaybeRefOrGetter<boolean>,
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
      enabled: toValue(isEnabled),
      context: SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT,
      fetchPolicy: "cache-and-network",
      keepPreviousResult: true,
    })),
  );
}
