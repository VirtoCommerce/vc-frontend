import type { LocationQueryRaw, LocationQueryValue } from "vue-router";

type RouteQueryValueType = LocationQueryValue | LocationQueryValue[] | undefined;

export function getQueryString(value: RouteQueryValueType): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export function getQueryArray(value: RouteQueryValueType): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => Boolean(item));
  }

  return value ? [value] : [];
}

/** Sets the param, or removes it from the query when the value is empty. */
export function setQueryValue(query: LocationQueryRaw, key: string, value: string | string[] | undefined): void {
  if (!value?.length) {
    delete query[key];
  } else {
    query[key] = value;
  }
}
