import { useQuery } from "@vue/apollo-composable";
import { computed, toValue } from "vue";
import { GetOrganizationPurchasedProductOrdersDocument } from "@/core/api/graphql/types";
import { globals } from "@/core/globals";
import type { DefaultContext } from "@apollo/client/core";
import type { MaybeRefOrGetter } from "vue";

export function useGetOrganizationPurchasedProductOrdersQuery(
  productId: MaybeRefOrGetter<string>,
  enabled: MaybeRefOrGetter<boolean> = true,
  context?: DefaultContext,
) {
  return useQuery(
    GetOrganizationPurchasedProductOrdersDocument,
    computed(() => ({
      productId: toValue(productId),
      storeId: globals.storeId,
      currencyCode: globals.currencyCode,
      cultureName: globals.cultureName,
      organizationId: globals.organizationId,
    })),
    computed(() => ({ enabled: toValue(enabled), context, fetchPolicy: "cache-and-network" })),
  );
}
