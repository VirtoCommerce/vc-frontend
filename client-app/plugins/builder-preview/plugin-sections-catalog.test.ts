import { describe, expect, it } from "vitest";
import { withPluginSections } from "./plugin-sections-catalog";
import type { PageBuilderSchemaType } from "./models/PageBuilderSchemaType";
import type { IDeclaredSiteBuilderSectionType } from "@/core/federation/contributions/site-builder-sections";

function hostSchemas(): PageBuilderSchemaType {
  return {
    blocks: { text: { type: "text", name: "Text" } },
    sections: { "text-block": { type: "text-block", name: "Text" } },
    shared: {},
    objects: {},
    templates: {
      page: { type: "page", name: "Page" },
      product: { type: "product", name: "Product", sections: ["text", "product-info"] } as never,
    },
    settingsSchema: {},
  };
}

function declared(
  entries: Record<string, Partial<IDeclaredSiteBuilderSectionType>>,
): Map<string, IDeclaredSiteBuilderSectionType> {
  return new Map(
    Object.entries(entries).map(([type, entry]) => [
      type,
      { plugin: "sample", kind: "section", schema: { name: type, settings: [] }, ...entry },
    ]),
  );
}

describe("withPluginSections", () => {
  it("adds declared sections to the sections and declared blocks to the blocks, each under its type", () => {
    const result = withPluginSections(
      hostSchemas(),
      declared({
        "sample-promo": { schema: { name: "Promo", icon: "megaphone", settings: [{ id: "title", type: "string" }] } },
        "sample-promo-item": { kind: "block", schema: { name: "Item", settings: [] } },
      }),
    );

    expect(result.sections["sample-promo"]).toEqual({
      type: "sample-promo",
      name: "Promo",
      icon: "megaphone",
      settings: [{ id: "title", type: "string" }],
    });
    expect(result.sections["sample-promo-item"]).toBeUndefined();
    expect(result.blocks["sample-promo-item"]).toEqual({ type: "sample-promo-item", name: "Item", settings: [] });
    expect(result.sections["text-block"]).toEqual({ type: "text-block", name: "Text" });
  });

  it("keeps the host's schema for a type the host has too", () => {
    const result = withPluginSections(
      hostSchemas(),
      declared({ "text-block": { schema: { name: "Plugin text", settings: [] } } }),
    );

    expect(result.sections["text-block"]).toEqual({ type: "text-block", name: "Text" });
  });

  it("adds no host type to a template's own list, whatever templates the plugin targets with it", () => {
    const result = withPluginSections(
      hostSchemas(),
      declared({ "text-block": { schema: { name: "Plugin text", settings: [], targetTemplates: ["product"] } } }),
    );

    expect(result.templates.product).toEqual(hostSchemas().templates.product);
  });

  it("adds a section to a template's own list only when the section targets that template", () => {
    const result = withPluginSections(
      hostSchemas(),
      declared({
        "sample-on-product": { schema: { name: "P", settings: [], targetTemplates: ["product"] } },
        "sample-anywhere": {},
      }),
    );

    expect((result.templates.product as unknown as { sections: string[] }).sections).toEqual([
      "text",
      "product-info",
      "sample-on-product",
    ]);
    expect(result.templates.page).toEqual({ type: "page", name: "Page" });
  });

  it("leaves the host's schemas as they are when no plugin declares a section", () => {
    const schemas = hostSchemas();

    expect(withPluginSections(schemas, new Map())).toBe(schemas);
  });
});
