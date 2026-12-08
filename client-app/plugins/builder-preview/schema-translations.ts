import { isRecord, Logger } from "@/core/utilities";
import { ignoreChunkLoadFailure } from "@/core/utilities/optional-chunk";
import type { PageBuilderSchemaType } from "./models/PageBuilderSchemaType";

/** English text -> its translation, per culture name. */
type SchemaTranslationsType = Record<string, Record<string, string>>;

type LocaleModulesType = Record<string, () => Promise<Record<string, string>>>;

export const SCHEMA_SOURCE_CULTURE = "en-US";

const TEXT_KEYS = new Set(["name", "label", "info", "placeholder", "title", "tab"]);

/** A default may already be a text per language, and a request's label is a path. */
const DATA_KEYS = new Set(["default", "preview", "request", "requests", "value"]);

/** The files load on demand, so that only the Site Builder preview fetches them. */
const locales = import.meta.glob("./schemas/locales/*.json", { import: "default" }) as LocaleModulesType;

export async function loadSchemaTranslations(modules: LocaleModulesType = locales): Promise<SchemaTranslationsType> {
  const entries = await Promise.all(
    Object.entries(modules).map(async ([path, load]) => {
      const culture = path.replace(/^.*\/|\.json$/g, "");
      const texts = await load().catch((error: unknown) => {
        ignoreChunkLoadFailure(error);
        Logger.error(`[builder-preview] Loading the schema translations for ${culture} failed:`, error);

        return {};
      });

      return [culture, texts];
    }),
  );

  return Object.fromEntries(entries) as SchemaTranslationsType;
}

/**
 * Each text the designer shows becomes a text per culture, `{ "en-US": "Title", "de-DE": "Titel" }`; one that no culture
 * translates stays as it is.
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

  // The designer does not show the theme settings' schema.
  const { settingsSchema, ...shown } = schemas;

  return { ...(walk(shown) as Omit<PageBuilderSchemaType, "settingsSchema">), settingsSchema };
}
