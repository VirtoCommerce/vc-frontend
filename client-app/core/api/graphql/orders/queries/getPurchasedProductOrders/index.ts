import { useQuery } from "@vue/apollo-composable";
import { computed, toValue } from "vue";
import { GetPurchasedProductOrdersDocument } from "@/core/api/graphql/types";
import { globals } from "@/core/globals";
import type { DefaultContext } from "@apollo/client/core";
import type { MaybeRefOrGetter } from "vue";

export function useGetPurchasedProductOrdersQuery(
  productId: MaybeRefOrGetter<string>,
  enabled: MaybeRefOrGetter<boolean> = true,
  context?: DefaultContext,
) {
  return useQuery(
    GetPurchasedProductOrdersDocument,
    computed(() => ({
      productId: toValue(productId),
      storeId: globals.storeId,
      currencyCode: globals.currencyCode,
      cultureName: globals.cultureName,
    })),
    computed(() => ({ enabled: toValue(enabled), context, fetchPolicy: "cache-and-network" })),
  );
}
