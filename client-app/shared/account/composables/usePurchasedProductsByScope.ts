import { computed, toValue } from "vue";
import {
  useGetOrganizationPurchasedProductOrdersQuery,
  useGetOrganizationPurchasedProductsQuery,
  useGetPurchasedProductOrdersQuery,
  useGetPurchasedProductsQuery,
} from "@/core/api/graphql/orders";
import type { OrderScopeType } from "../types";
import type { PurchasedProductsVariablesType } from "@/core/api/graphql/orders";
import type { ApolloError } from "@apollo/client/core";
import type { MaybeRefOrGetter, Ref } from "vue";

interface IQueryState<TResult> {
  result: Ref<TResult | undefined>;
  loading: Ref<boolean>;
  error: Ref<ApolloError | null>;
}

/** The purchased products of the buyer or of their organization, by the chosen scope. */
export function usePurchasedProductsByScope(
  scope: MaybeRefOrGetter<OrderScopeType>,
  variables: MaybeRefOrGetter<PurchasedProductsVariablesType>,
) {
  const isOrganization = computed(() => toValue(scope) === "organization");

  return selectByScope(
    isOrganization,
    useGetPurchasedProductsQuery(variables, () => !isOrganization.value),
    useGetOrganizationPurchasedProductsQuery(variables, isOrganization),
    (result) => result.purchasedProducts,
    (result) => result.organizationPurchasedProducts,
  );
}

/** The orders one product was bought in, by the buyer or by their organization. */
export function usePurchasedProductOrdersByScope(
  scope: MaybeRefOrGetter<OrderScopeType>,
  productId: MaybeRefOrGetter<string>,
) {
  const isOrganization = computed(() => toValue(scope) === "organization");

  return selectByScope(
    isOrganization,
    useGetPurchasedProductOrdersQuery(productId, () => !isOrganization.value),
    useGetOrganizationPurchasedProductOrdersQuery(productId, isOrganization),
    (result) => result.purchasedProducts,
    (result) => result.organizationPurchasedProducts,
  );
}

function selectByScope<TPrivate, TOrganization, TConnection>(
  isOrganization: Ref<boolean>,
  privateQuery: IQueryState<TPrivate>,
  organizationQuery: IQueryState<TOrganization>,
  getPrivateConnection: (result: TPrivate) => TConnection | null | undefined,
  getOrganizationConnection: (result: TOrganization) => TConnection | null | undefined,
) {
  const connection = computed<TConnection | undefined>(() => {
    const privateResult = privateQuery.result.value;
    const organizationResult = organizationQuery.result.value;

    if (isOrganization.value) {
      return organizationResult ? (getOrganizationConnection(organizationResult) ?? undefined) : undefined;
    }

    return privateResult ? (getPrivateConnection(privateResult) ?? undefined) : undefined;
  });
  // Only the query of the current scope runs: the other one is disabled and not loading.
  const loading = computed(() => privateQuery.loading.value || organizationQuery.loading.value);
  const error = computed(() => (isOrganization.value ? organizationQuery.error.value : privateQuery.error.value));

  return { connection, loading, error };
}
