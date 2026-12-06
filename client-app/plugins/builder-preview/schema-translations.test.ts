import { afterEach, describe, expect, it, vi } from "vitest";
import { isTranslatableDictionary } from "@/core/theme-snapshot/translatable";
import { Logger } from "@/core/utilities";
import { loadSchemaTranslations, SCHEMA_SOURCE_CULTURE, translateSchemaTexts } from "./schema-translations";
import type { PageBuilderSchemaType } from "./models/PageBuilderSchemaType";

/** The languages of the Site Builder designer's own interface. */
const DESIGNER_LANGUAGES = ["ar", "de", "es", "fi", "fr", "he", "it", "ja", "no", "pl", "pt", "ru", "sv", "zh"];

const TEXT_KEYS = new Set(["name", "label", "info", "placeholder", "title", "tab"]);
const DATA_KEYS = new Set(["default", "preview", "request", "requests", "value"]);

const schemaFiles: Record<string, unknown> = import.meta.glob("./schemas/**/*.json", {
  eager: true,
  import: "default",
});

function schemasOf(sections: PageBuilderSchemaType["sections"]): PageBuilderSchemaType {
  return { blocks: {}, sections, shared: {}, objects: {}, templates: {}, settingsSchema: {} };
}

function textsOf(value: unknown, texts = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    value.forEach((item) => textsOf(item, texts));
  } else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (TEXT_KEYS.has(key) && typeof item === "string") {
        texts.add(item);
      } else if (!DATA_KEYS.has(key)) {
        textsOf(item, texts);
      }
    }
  }

  return texts;
}

describe("translateSchemaTexts", () => {
  const translations = {
    "de-DE": { Banner: "Banner-Bereich", Title: "Titel", Left: "Links", Content: "Inhalt", Hint: "" },
    "fr-FR": { Title: "Titre" },
  };

  it("gives each text the designer shows a text per culture, English first", () => {
    const schemas = schemasOf({
      banner: {
        type: "banner",
        name: "Banner",
        settings: [
          { id: "title", type: "string", label: "Title", tab: "Content" },
          { id: "align", type: "select", label: "Unknown", options: [{ label: "Left", value: "Left" }] },
          { id: "seo", type: "object", title: "Title", element: [{ id: "text", type: "text", info: "Hint" }] },
        ],
      },
    });

    expect(translateSchemaTexts(schemas, translations).sections).toEqual({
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
            element: [{ id: "text", type: "text", info: "Hint" }],
          },
        ],
      },
    });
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

  it("leaves out the texts of a culture whose file fails to load", async () => {
    vi.spyOn(Logger, "error").mockImplementation(() => undefined);

    await expect(
      loadSchemaTranslations({
        "./schemas/locales/de-DE.json": () => Promise.resolve({ Title: "Titel" }),
        "./schemas/locales/fr-FR.json": () => Promise.reject(new Error("chunk")),
      }),
    ).resolves.toEqual({ "de-DE": { Title: "Titel" }, "fr-FR": {} });
  });
});

describe("the built-in schemas' translations", () => {
  it("cover the designer's languages, each file a culture with only texts the schemas show", async () => {
    const translations = await loadSchemaTranslations();
    const texts = textsOf(
      Object.entries(schemaFiles).filter(
        ([path]) => !path.includes("/locales/") && !path.endsWith("/settings_schema.json"),
      ),
    );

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
