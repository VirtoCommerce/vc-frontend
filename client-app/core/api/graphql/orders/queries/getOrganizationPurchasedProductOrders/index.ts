import { useQuery } from "@vue/apollo-composable";
import { computed, toValue } from "vue";
import { SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT } from "@/core/api/graphql/consts";
import { GetOrganizationPurchasedProductOrdersDocument } from "@/core/api/graphql/types";
import { globals } from "@/core/globals";
import type { MaybeRefOrGetter } from "vue";

export function useGetOrganizationPurchasedProductOrdersQuery(
  productId: MaybeRefOrGetter<string>,
  isEnabled: MaybeRefOrGetter<boolean>,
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
    computed(() => ({
      enabled: toValue(isEnabled),
      context: SUPPRESS_ERROR_NOTIFICATIONS_CONTEXT,
      fetchPolicy: "cache-and-network",
    })),
  );
}
