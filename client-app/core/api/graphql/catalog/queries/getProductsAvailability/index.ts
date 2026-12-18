import { useQuery } from "@vue/apollo-composable";
import { computed, toValue } from "vue";
import { SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT } from "@/core/api/graphql/consts";
import { GetProductsAvailabilityDocument } from "@/core/api/graphql/types";
import { globals } from "@/core/globals";
import type { MaybeRefOrGetter } from "vue";

export function useGetProductsAvailabilityQuery(productIds: MaybeRefOrGetter<string[]>) {
  return useQuery(
    GetProductsAvailabilityDocument,
    computed(() => {
      const ids = toValue(productIds);

      return {
        storeId: globals.storeId,
        userId: globals.userId,
        currencyCode: globals.currencyCode,
        cultureName: globals.cultureName,
        productIds: ids,
        first: ids.length,
      };
    }),
    computed(() => ({
      enabled: toValue(productIds).length > 0,
      fetchPolicy: "network-only" as const,
      context: SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT,
    })),
  );
}
