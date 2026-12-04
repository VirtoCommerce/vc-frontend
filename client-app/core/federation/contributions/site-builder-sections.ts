import { shallowRef } from "vue";
import { isTranslatableDictionary } from "@/core/theme-snapshot/translatable";
import { isRecord, Logger } from "@/core/utilities";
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

const SECTION_KINDS = new Set<unknown>(["section", "block"]);

/** The server keeps it for the theme's own section types. */
const RESERVED_PREFIX = "custom-";

const declaredSections = shallowRef(new Map<string, IDeclaredSiteBuilderSectionType>());

function malformed(plugin: string, entry: unknown, what: string): never {
  throw new Error(`"${plugin}" declares a malformed Site Builder section ${JSON.stringify(entry)}: ${what}`);
}

/** As the designer reads a name: a text, or a text per culture name such as "en-US", none of them blank. */
function isSectionName(name: unknown): boolean {
  return typeof name === "string"
    ? name.trim() !== ""
    : isTranslatableDictionary(name) && Object.values(name).every((text) => text.trim() !== "");
}

/** Throws on what the plugin's build would have refused. */
function checkShape(plugin: string, entry: ISiteBuilderSectionContributionType): void {
  if (!isRecord(entry) || typeof entry.type !== "string") {
    malformed(plugin, entry, "`type` must be a string");
  }
  if (!SECTION_KINDS.has(entry.kind)) {
    malformed(plugin, entry.type, '`kind` must be "section" or "block"');
  }
  const { schema } = entry;
  if (!isRecord(schema) || !isSectionName(schema.name)) {
    malformed(plugin, entry.type, '`schema.name` must be a text or a text per culture name such as "en-US"');
  }
  if (!Array.isArray(schema.settings) || !schema.settings.every((field) => isRecord(field))) {
    malformed(plugin, entry.type, "`schema.settings` must be a list of fields");
  }
}

/** Why this storefront cannot take the type; empty if it can. */
function unplaceableReason(
  plugin: string,
  type: string,
  sections: Map<string, IDeclaredSiteBuilderSectionType>,
): string {
  const prefix = `${plugin}-`;
  if (!type.startsWith(prefix) || type.length === prefix.length) {
    return `which does not start with "${prefix}"`;
  }
  if (type.startsWith(RESERVED_PREFIX)) {
    return `which starts with "${RESERVED_PREFIX}", kept for the theme's own section types`;
  }
  const owner = sections.get(type);
  if (owner && owner.plugin !== plugin) {
    return `already declared by "${owner.plugin}"`;
  }
  return "";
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
