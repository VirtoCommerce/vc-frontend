import { computed, toValue, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { DEFAULT_SORT } from "@/core/constants";
import { Sort } from "@/core/types";
import { toLocalDateOnly } from "@/core/utilities";
import type { OrdersFilterDataType } from "../types";
import type { MaybeRefOrGetter } from "vue";
import type { LocationQuery, LocationQueryRaw, LocationQueryValue } from "vue-router";

export type OrdersListStateType = {
  keyword: string;
  filter: OrdersFilterDataType;
  sort: string;
  page: number;
};

type QueryValueType = LocationQueryValue | LocationQueryValue[] | undefined;

const ORDERS_ROUTE_NAME = "Orders";
const LIST_QUERY_KEYS = ["keyword", "status", "customerName", "startDate", "endDate", "sort", "page"];
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The search, filters, sort and page of the orders list, kept in the route query so Back, a reload
 * or a shared link opens the same list. Empty and default values are left out of the URL.
 * @param sortColumns columns the list may be sorted by; any other sort in the URL is ignored
 */
export function useOrdersListQuery(sortColumns: MaybeRefOrGetter<string[]>) {
  const route = useRoute();
  const router = useRouter();

  const state = computed<OrdersListStateType>(() => readOrdersListQuery(route.query, toValue(sortColumns)));
  // The route moves on before the list unmounts: the query of the next page is not the list's.
  const isListRoute = computed(() => route.name === ORDERS_ROUTE_NAME);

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

  // One replace for the whole query: two setters of useRouteQueryParam in the same tick would overwrite each other.
  function write(patch: Partial<OrdersListStateType>): OrdersListStateType {
    const query: LocationQueryRaw = { ...(pendingQuery ?? route.query) };
    const next = { ...readOrdersListQuery(query as LocationQuery, toValue(sortColumns)), ...patch };

    put(query, "keyword", next.keyword);
    put(query, "status", next.filter.statuses);
    put(query, "customerName", next.filter.customerNames);
    put(query, "startDate", next.filter.startDate);
    put(query, "endDate", next.filter.endDate);
    put(query, "sort", next.sort === DEFAULT_SORT.toString() ? "" : next.sort);
    put(query, "page", next.page > 1 ? String(next.page) : "");

    pendingQuery = query;

    if (isListRoute.value) {
      void router.replace({ query });
    }

    return readOrdersListQuery(query as LocationQuery, toValue(sortColumns));
  }

  return { state, isListRoute, write };
}

export function hasOrdersListQuery(query: LocationQuery): boolean {
  return LIST_QUERY_KEYS.some((key) => key in query);
}

export function readOrdersListQuery(query: LocationQuery, sortColumns: string[]): OrdersListStateType {
  const sort = Sort.fromString(asString(query.sort));

  return {
    keyword: asString(query.keyword),
    filter: {
      statuses: asArray(query.status),
      customerNames: asArray(query.customerName),
      startDate: asDateOnly(query.startDate),
      endDate: asDateOnly(query.endDate),
    },
    sort: sortColumns.includes(sort.column) ? sort.toString() : DEFAULT_SORT.toString(),
    page: Math.max(Number.parseInt(asString(query.page), 10) || 1, 1),
  };
}

function asString(value: QueryValueType): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function asArray(value: QueryValueType): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => Boolean(item));
  }

  return value ? [value] : [];
}

// A calendar day that exists, read back as local midnight: "2026-02-31" or "yesterday" count as no date.
function asDateOnly(value: QueryValueType): string | undefined {
  const dateOnly = asString(value);

  if (!DATE_ONLY_PATTERN.test(dateOnly)) {
    return undefined;
  }

  const date = new Date(`${dateOnly}T00:00:00`);

  return !Number.isNaN(date.valueOf()) && toLocalDateOnly(date) === dateOnly ? dateOnly : undefined;
}

function put(query: LocationQueryRaw, key: string, value: string | string[] | undefined): void {
  if (!value?.length) {
    delete query[key];
  } else {
    query[key] = value;
  }
}
