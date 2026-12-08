import { getLanguageCode, isRecord } from "@/core/utilities";
import { CULTURE_NAME, CULTURE_NAME_WITH_SUBTAG } from "@/core-api/site-builder-sections.mjs";

/** A dictionary has at least one culture name with a subtag, so a row such as `{ "sku": "X1" }` stays a row. */
export function isTranslatableDictionary(value: unknown): value is Record<string, string> {
  if (!isRecord(value)) {
    return false;
  }

  const entries = Object.entries(value);

  return (
    entries.some(([key]) => CULTURE_NAME_WITH_SUBTAG.test(key)) &&
    entries.every(([key, text]) => CULTURE_NAME.test(key) && typeof text === "string")
  );
}

export function pickTranslation(
  dictionary: Record<string, string>,
  cultureName: string,
  defaultCultureName: string,
): string {
  const entries = Object.entries(dictionary);
  const language = getLanguageCode(cultureName);
  const find = (matches: (key: string) => boolean) => entries.find(([key]) => matches(key.toLowerCase()))?.[1];

  return (
    find((key) => key === cultureName.toLowerCase()) ??
    find((key) => key === language) ??
    find((key) => getLanguageCode(key) === language) ??
    find((key) => key === defaultCultureName.toLowerCase()) ??
    entries[0]?.[1] ??
    ""
  );
}

export function resolveTranslatableValues<T>(value: T, cultureName: string, defaultCultureName: string): T {
  if (isTranslatableDictionary(value)) {
    return pickTranslation(value, cultureName, defaultCultureName) as T;
  }

  if (Array.isArray(value)) {
    return value.map((item: unknown) => resolveTranslatableValues(item, cultureName, defaultCultureName)) as T;
  }

  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        resolveTranslatableValues(item, cultureName, defaultCultureName),
      ]),
    ) as T;
  }

  return value;
}
