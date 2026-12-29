import type { LocationQueryRaw, LocationQueryValue } from "vue-router";

type RouteQueryValueType = LocationQueryValue | LocationQueryValue[] | undefined;

export function getQueryString(value: RouteQueryValueType): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** The non-empty values of the param, each once. */
export function getQueryArray(value: RouteQueryValueType): string[] {
  const values = Array.isArray(value) ? value : [value];

  return [...new Set(values.filter((item): item is string => Boolean(item)))];
}

/** Sets the param, or removes it from the query when the value is empty. */
export function setQueryValue(query: LocationQueryRaw, key: string, value: string | string[] | undefined): void {
  if (!value?.length) {
    delete query[key];
  } else {
    query[key] = value;
  }
}
