import { useQuery } from "@vue/apollo-composable";
import { computed, toValue } from "vue";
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
    computed(() => ({ enabled: toValue(productIds).length > 0, fetchPolicy: "network-only" as const })),
  );
}
