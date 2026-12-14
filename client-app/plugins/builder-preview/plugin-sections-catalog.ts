import type { PageBuilderDescriptorType } from "./models/PageBuilderComponentType";
import type { PageBuilderSchemaItemType, PageBuilderSchemaType } from "./models/PageBuilderSchemaType";
import type { IDeclaredSiteBuilderSectionType } from "@/core/federation/contributions/site-builder-sections";
import type { SiteBuilderSectionKindType } from "@/core/federation/contributions/types";

interface ITemplateSchemaType {
  /** When present, the section types the template takes, beside the plugins' that name it in `targetTemplates`. */
  sections?: unknown;
}

function schemasOf(
  declared: ReadonlyMap<string, IDeclaredSiteBuilderSectionType>,
  kind: SiteBuilderSectionKindType,
  host: PageBuilderSchemaItemType,
) {
  return Object.fromEntries(
    [...declared]
      .filter(([type, section]) => section.kind === kind && !(type in host))
      .map(([type, { schema }]): [string, PageBuilderDescriptorType] => [type, { ...schema, type }]),
  );
}

/** A template that lists its section types takes a plugin's section only where the section names it. */
function withTargetedSections(templates: PageBuilderSchemaItemType, sections: PageBuilderSchemaItemType) {
  return Object.fromEntries(
    Object.entries(templates).map(([name, template]) => {
      const listed = (template as ITemplateSchemaType).sections;
      if (!Array.isArray(listed)) {
        return [name, template];
      }
      const targeted = Object.keys(sections).filter(
        (type) => !listed.includes(type) && sections[type].targetTemplates?.includes(name),
      );
      return [name, targeted.length ? { ...template, sections: [...listed, ...targeted] } : template];
    }),
  );
}

/** The plugins' declared section and block types added to the host's; a host type of the same name wins. */
export function withPluginSections(
  schemas: PageBuilderSchemaType,
  declared: ReadonlyMap<string, IDeclaredSiteBuilderSectionType>,
): PageBuilderSchemaType {
  if (!declared.size) {
    return schemas;
  }
  const sections = schemasOf(declared, "section", schemas.sections);
  const blocks = schemasOf(declared, "block", schemas.blocks);

  return {
    ...schemas,
    sections: { ...sections, ...schemas.sections },
    blocks: { ...blocks, ...schemas.blocks },
    templates: withTargetedSections(schemas.templates, sections),
  };
}
