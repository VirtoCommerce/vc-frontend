import { shallowRef } from "vue";
import { Logger } from "@/core/utilities";
import { siteBuilderSectionError, siteBuilderSectionTypeError } from "@/core-api/site-builder-sections.mjs";
import type {
  ISiteBuilderSectionContributionType,
  ISiteBuilderSectionSchemaType,
  SiteBuilderSectionKindType,
} from "./types";

export interface IDeclaredSiteBuilderSectionType {
  plugin: string;
  kind: SiteBuilderSectionKindType;
  schema: ISiteBuilderSectionSchemaType;
}

const declaredSections = shallowRef(new Map<string, IDeclaredSiteBuilderSectionType>());

/** Throws on what the plugin's build refuses too. */
function checkShape(plugin: string, entry: unknown): asserts entry is ISiteBuilderSectionContributionType {
  const error = siteBuilderSectionError(entry);
  if (error) {
    const type = (entry as { type?: unknown } | null)?.type;
    throw new Error(`"${plugin}" declares a malformed Site Builder section ${JSON.stringify(type ?? null)}: ${error}`);
  }
}

/** Why this storefront cannot take the type; undefined if it can. */
function unplaceableReason(
  plugin: string,
  type: string,
  sections: Map<string, IDeclaredSiteBuilderSectionType>,
): string | undefined {
  const typeError = siteBuilderSectionTypeError(type, plugin);
  if (typeError) {
    return `whose type ${typeError}`;
  }
  const owner = sections.get(type);
  if (owner && owner.plugin !== plugin) {
    return `already declared by "${owner.plugin}"`;
  }
  return undefined;
}

/** Declares a plugin's section and block types. Throws on a malformed entry, before declaring any. */
export function declareSiteBuilderSections(
  plugin: string,
  entries: ISiteBuilderSectionContributionType[] | undefined,
): void {
  const list = Array.isArray(entries) ? entries : [];
  list.forEach((entry) => checkShape(plugin, entry));

  const sections = new Map(declaredSections.value);
  for (const { type, kind, schema } of list) {
    const reason = unplaceableReason(plugin, type, sections);
    if (reason) {
      Logger.warn(`[MF] "${plugin}" declares Site Builder section "${type}", ${reason} - skipped`);
      continue;
    }
    sections.set(type, { plugin, kind, schema });
  }
  if (list.length) {
    declaredSections.value = sections;
  }
}

export function withdrawSiteBuilderSections(plugin: string): void {
  const sections = new Map([...declaredSections.value].filter(([, declared]) => declared.plugin !== plugin));
  if (sections.size !== declaredSections.value.size) {
    declaredSections.value = sections;
  }
}

/** Reactive: the types of the plugins that passed their `when`, minus those that failed to load. */
export function getDeclaredSiteBuilderSections(): ReadonlyMap<string, IDeclaredSiteBuilderSectionType> {
  return declaredSections.value;
}

/** Specs only. */
export function resetDeclaredSiteBuilderSections(): void {
  declaredSections.value = new Map();
}
