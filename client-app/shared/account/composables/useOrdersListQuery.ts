import { computed, toValue, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { DEFAULT_SORT } from "@/core/constants";
import { QueryParamName } from "@/core/enums";
import { Sort } from "@/core/types";
import { toIsoCalendarDate } from "@/core/utilities/date";
import { getQueryArray, getQueryString, setQueryValue } from "@/core/utilities/route-query";
import { ROUTES } from "@/router/routes/constants";
import type { OrdersFilterDataType } from "../types";
import type { MaybeRefOrGetter } from "vue";
import type { LocationQuery, LocationQueryRaw } from "vue-router";

export type OrdersListStateType = {
  keyword: string;
  filter: OrdersFilterDataType;
  sort: string;
  page: number;
};

const LIST_QUERY = {
  KEYWORD: "keyword",
  STATUS: "status",
  CUSTOMER_NAME: "customerName",
  START_DATE: "startDate",
  END_DATE: "endDate",
  SORT: QueryParamName.Sort,
  PAGE: QueryParamName.Page,
} as const;
const LIST_QUERY_KEYS = Object.values(LIST_QUERY);

/**
 * The search, filters, sort and page of the orders list, kept in the route query for Back, a reload
 * and shared links. The order scope is not part of it. Empty and default values are left out of the URL.
 * @param sortColumns columns the list may be sorted by; any other sort in the URL is ignored
 */
export function useOrdersListQuery(sortColumns: MaybeRefOrGetter<string[]>) {
  const route = useRoute();
  const router = useRouter();

  const state = computed<OrdersListStateType>(() => readOrdersListQuery(route.query, toValue(sortColumns)));
  // The route moves on before the list unmounts: the query of the next page is not the list's.
  const isListRoute = computed(() => route.name === ROUTES.ORDERS.NAME);

  // The router applies a replace asynchronously: a write made before that builds on this query, not on the old route.
  // On a page of another route nothing is replaced, and the query lives here only.
  let pendingQuery: LocationQueryRaw | undefined;

  watch(
    () => route.query,
    () => {
      if (isListRoute.value) {
        pendingQuery = undefined;
      }
    },
    { flush: "sync" },
  );

  function replaceQuery(query: LocationQueryRaw): void {
    pendingQuery = query;

    if (isListRoute.value) {
      void router.replace({ query });
    }
  }

  // One replace for the whole query: two setters of useRouteQueryParam in the same tick would overwrite each other.
  function write(patch: Partial<OrdersListStateType>): OrdersListStateType {
    const query: LocationQueryRaw = { ...(pendingQuery ?? route.query) };
    const next = { ...readOrdersListQuery(query as LocationQuery, toValue(sortColumns)), ...patch };

    setQueryValue(query, LIST_QUERY.KEYWORD, next.keyword);
    setQueryValue(query, LIST_QUERY.STATUS, next.filter.statuses);
    setQueryValue(query, LIST_QUERY.CUSTOMER_NAME, next.filter.customerNames);
    setQueryValue(query, LIST_QUERY.START_DATE, next.filter.startDate);
    setQueryValue(query, LIST_QUERY.END_DATE, next.filter.endDate);
    setQueryValue(query, LIST_QUERY.SORT, next.sort === DEFAULT_SORT.toString() ? "" : next.sort);
    setQueryValue(query, LIST_QUERY.PAGE, next.page > 1 ? String(next.page) : "");

    replaceQuery(query);

    return readOrdersListQuery(query as LocationQuery, toValue(sortColumns));
  }

  /** Takes the list out of the link; the other params stay. */
  function clear(): void {
    const query: LocationQueryRaw = { ...(pendingQuery ?? route.query) };

    LIST_QUERY_KEYS.forEach((key) => delete query[key]);
    replaceQuery(query);
  }

  return { state, isListRoute, write, clear };
}

export function hasOrdersListQuery(query: LocationQuery): boolean {
  return LIST_QUERY_KEYS.some((key) => key in query);
}

function readOrdersListQuery(query: LocationQuery, sortColumns: string[]): OrdersListStateType {
  const sort = Sort.fromString(getQueryString(query[LIST_QUERY.SORT]));

  return {
    keyword: getQueryString(query[LIST_QUERY.KEYWORD]),
    filter: {
      statuses: getQueryArray(query[LIST_QUERY.STATUS]),
      customerNames: getQueryArray(query[LIST_QUERY.CUSTOMER_NAME]),
      startDate: toIsoCalendarDate(getQueryString(query[LIST_QUERY.START_DATE])),
      endDate: toIsoCalendarDate(getQueryString(query[LIST_QUERY.END_DATE])),
    },
    sort: sortColumns.includes(sort.column) ? sort.toString() : DEFAULT_SORT.toString(),
    page: Math.max(Number.parseInt(getQueryString(query[LIST_QUERY.PAGE]), 10) || 1, 1),
  };
}
