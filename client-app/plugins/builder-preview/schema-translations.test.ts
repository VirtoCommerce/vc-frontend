import { afterEach, describe, expect, it, vi } from "vitest";
import { isTranslatableDictionary } from "@/core/theme-snapshot/translatable";
import { Logger } from "@/core/utilities";
import { ignoreChunkLoadFailure } from "@/core/utilities/optional-chunk";
import { loadSchemaTranslations, SCHEMA_SOURCE_CULTURE, translateSchemaTexts } from "./schema-translations";
import type { PageBuilderSchemaType } from "./models/PageBuilderSchemaType";

vi.mock("@/core/utilities/optional-chunk", () => ({ ignoreChunkLoadFailure: vi.fn() }));

/** The languages vc-module-site-builder's designer is translated into, English aside. */
const DESIGNER_LANGUAGES = ["ar", "de", "es", "fi", "fr", "he", "it", "ja", "no", "pl", "pt", "ru", "sv", "zh"];

const schemaFiles: Record<string, unknown> = import.meta.glob("./schemas/**/*.json", {
  eager: true,
  import: "default",
});

function schemasOf(sections: PageBuilderSchemaType["sections"]): PageBuilderSchemaType {
  return { blocks: {}, sections, shared: {}, objects: {}, templates: {}, settingsSchema: {} };
}

function translatedTexts(value: unknown, texts = new Set<string>()): Set<string> {
  if (isTranslatableDictionary(value)) {
    texts.add(value[SCHEMA_SOURCE_CULTURE]);
  } else if (Array.isArray(value)) {
    value.forEach((item) => translatedTexts(item, texts));
  } else if (value && typeof value === "object") {
    Object.values(value).forEach((item) => translatedTexts(item, texts));
  }

  return texts;
}

describe("translateSchemaTexts", () => {
  const translations = {
    "de-DE": { Banner: "Banner-Bereich", Title: "Titel", Left: "Links", Content: "Inhalt", Hint: "Hinweis" },
    "fr-FR": { Title: "Titre", Content: "" },
  };

  it("gives each text the designer shows a text per culture, English first", () => {
    const schemas = schemasOf({
      banner: {
        type: "banner",
        name: "Banner",
        settings: [
          { id: "title", type: "string", label: "Title", tab: "Content" },
          { id: "align", type: "select", label: "Unknown", options: [{ label: "Left", value: "Left" }] },
          {
            id: "seo",
            type: "object",
            title: "Title",
            element: [{ id: "text", type: "text", info: "Hint", placeholder: "Banner" }],
          },
        ],
      },
    });

    const { sections } = translateSchemaTexts(schemas, translations);

    expect(sections).toEqual({
      banner: {
        type: "banner",
        name: { "en-US": "Banner", "de-DE": "Banner-Bereich" },
        settings: [
          {
            id: "title",
            type: "string",
            label: { "en-US": "Title", "de-DE": "Titel", "fr-FR": "Titre" },
            tab: { "en-US": "Content", "de-DE": "Inhalt" },
          },
          {
            id: "align",
            type: "select",
            label: "Unknown",
            options: [{ label: { "en-US": "Left", "de-DE": "Links" }, value: "Left" }],
          },
          {
            id: "seo",
            type: "object",
            title: { "en-US": "Title", "de-DE": "Titel", "fr-FR": "Titre" },
            element: [
              {
                id: "text",
                type: "text",
                info: { "en-US": "Hint", "de-DE": "Hinweis" },
                placeholder: { "en-US": "Banner", "de-DE": "Banner-Bereich" },
              },
            ],
          },
        ],
      },
    });
    expect(Object.keys(sections.banner.settings?.[0].label ?? {})).toEqual(["en-US", "de-DE", "fr-FR"]);
  });

  it("leaves a block's preview content, a field's default and request and a text already per culture as they are", () => {
    const name = { "en-US": "Banner", "de-DE": "Mein Banner" };
    const settings = [
      { id: "title", type: "select", label: "Unknown", default: { title: "Title" }, request: { label: "Title" } },
    ];
    const banner = { type: "banner", name, preview: { name: "Title" }, settings };
    const schemas = schemasOf({ banner });

    expect(translateSchemaTexts(schemas, translations).sections.banner).toEqual({
      type: "banner",
      name,
      preview: { name: "Title" },
      settings,
    });
  });

  it("leaves the theme settings' schema as it is", () => {
    const settingsSchema = { settings_schema: { type: "settings_schema", name: "Title" } };

    expect(translateSchemaTexts({ ...schemasOf({}), settingsSchema }, translations).settingsSchema).toBe(
      settingsSchema,
    );
  });

  it("names its texts in the form the designer and the storefront read as one text per culture", () => {
    const { sections } = translateSchemaTexts(schemasOf({ banner: { type: "banner", name: "Banner" } }), translations);

    expect(isTranslatableDictionary(sections.banner.name)).toBe(true);
  });
});

describe("loadSchemaTranslations", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("leaves out the texts of a culture whose file fails to load, and claims the failure", async () => {
    const error = new Error("chunk");
    const logError = vi.spyOn(Logger, "error").mockImplementation(() => undefined);

    await expect(
      loadSchemaTranslations({
        "./schemas/locales/de-DE.json": () => Promise.resolve({ Title: "Titel" }),
        "./schemas/locales/fr-FR.json": () => Promise.reject(error),
      }),
    ).resolves.toEqual({ "de-DE": { Title: "Titel" }, "fr-FR": {} });
    expect(ignoreChunkLoadFailure).toHaveBeenCalledExactlyOnceWith(error);
    expect(logError).toHaveBeenCalledExactlyOnceWith(expect.any(String), error);
  });
});

describe("the built-in schemas' translations", () => {
  it("cover the designer's languages, each file a culture with only texts the schemas show", async () => {
    const translations = await loadSchemaTranslations();
    const schemas = Object.fromEntries(
      Object.entries(schemaFiles).filter(
        ([path]) => !path.includes("/locales/") && !path.endsWith("/settings_schema.json"),
      ),
    ) as PageBuilderSchemaType["sections"];
    const texts = translatedTexts(translateSchemaTexts(schemasOf(schemas), translations));

    expect(
      Object.keys(translations)
        .map((culture) => culture.split("-")[0])
        .sort((a, b) => a.localeCompare(b)),
    ).toEqual(DESIGNER_LANGUAGES);
    expect(Object.keys(translations)).not.toContain(SCHEMA_SOURCE_CULTURE);
    for (const [culture, entries] of Object.entries(translations)) {
      expect(isTranslatableDictionary({ [culture]: "" }), culture).toBe(true);
      expect(
        Object.keys(entries).filter((text) => !texts.has(text)),
        culture,
      ).toEqual([]);
      expect(
        Object.entries(entries).filter(([, text]) => typeof text !== "string" || !text.trim()),
        culture,
      ).toEqual([]);
    }
  });
});
