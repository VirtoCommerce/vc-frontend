import { isRecord } from "@/core/utilities";
import type { PageBuilderSchemaType } from "./models/PageBuilderSchemaType";

/** English text -> its translation, per culture name. */
export type SchemaTranslationsType = Record<string, Record<string, string>>;

type LocaleModulesType = Record<string, () => Promise<Record<string, string>>>;

/** The culture the built-in schemas are written in. */
export const SCHEMA_SOURCE_CULTURE = "en-US";

/** The keys whose text the designer shows: a schema's name, a field's label, hint, placeholder, title and tab, an option's label. */
const TEXT_KEYS = new Set(["name", "label", "info", "placeholder", "title", "tab"]);

/** Values, not texts to show: a field's default, a block's preview content, a search's request. */
const DATA_KEYS = new Set(["default", "preview", "request", "value"]);

const locales = import.meta.glob("./schemas/locales/*.json", { import: "default" }) as LocaleModulesType;

/** The translations of the built-in schemas' texts, one file per culture, loaded only for the Site Builder designer. */
export async function loadSchemaTranslations(modules: LocaleModulesType = locales): Promise<SchemaTranslationsType> {
  const entries = await Promise.all(
    Object.entries(modules).map(async ([path, load]) => [path.replace(/^.*\/|\.json$/g, ""), await load()]),
  );

  return Object.fromEntries(entries) as SchemaTranslationsType;
}

/**
 * The schemas with each text the designer shows as a text per culture, `{ "en-US": "Title", "de-DE": "Titel" }`, the
 * form a custom or plugin section's name takes. A text no culture translates stays as it is.
 */
export function translateSchemaTexts(
  schemas: PageBuilderSchemaType,
  translations: SchemaTranslationsType,
): PageBuilderSchemaType {
  const cultures = Object.entries(translations).filter(([culture]) => culture !== SCHEMA_SOURCE_CULTURE);

  const translate = (text: string): string | Record<string, string> => {
    const translated = cultures.flatMap(([culture, texts]): [string, string][] =>
      Object.hasOwn(texts, text) && texts[text].trim() ? [[culture, texts[text]]] : [],
    );

    return translated.length ? Object.fromEntries([[SCHEMA_SOURCE_CULTURE, text], ...translated]) : text;
  };

  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      return value.map(walk);
    }

    if (!isRecord(value)) {
      return value;
    }

    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => {
        if (DATA_KEYS.has(key)) {
          return [key, item];
        }

        return [key, TEXT_KEYS.has(key) && typeof item === "string" && item.trim() ? translate(item) : walk(item)];
      }),
    );
  };

  return walk(schemas) as PageBuilderSchemaType;
}
