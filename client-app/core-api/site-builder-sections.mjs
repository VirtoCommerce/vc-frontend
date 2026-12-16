// Shared by manifest.mjs (node) and the host loader (browser), so no imports.

/** The server's limit on a schema key, a name and a label. */
const MAX_SECTION_TEXT = 256;

const SECTION_KINDS = new Set(["section", "block"]);
/** Lowercase words joined by "-", like the host's own section types. */
const SECTION_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** The server keeps it for the theme's own section types. */
const RESERVED_PREFIX = "custom-";
/** As the designer reads a text per culture: culture names, at least one with a subtag such as "en-US". */
export const CULTURE_NAME = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i;
export const CULTURE_NAME_WITH_SUBTAG = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})+$/i;

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isStringList(value) {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && item !== "");
}

function textsOf(name) {
  if (typeof name === "string") {
    return [name];
  }
  return isPlainObject(name) ? Object.values(name) : [];
}

function nameError(name) {
  const texts = textsOf(name);
  if (!texts.length || texts.some((text) => typeof text !== "string" || text.trim() === "")) {
    return "`schema.name` must be a non-empty text, or a non-empty text per language";
  }
  if (isPlainObject(name)) {
    const cultures = Object.keys(name);
    if (
      !cultures.every((key) => CULTURE_NAME.test(key)) ||
      !cultures.some((key) => CULTURE_NAME_WITH_SUBTAG.test(key))
    ) {
      return '`schema.name` per language must be keyed by culture names, such as "en-US"';
    }
  }
  if (texts.some((text) => text.length > MAX_SECTION_TEXT)) {
    return `\`schema.name\` must be at most ${MAX_SECTION_TEXT} characters`;
  }
  return undefined;
}

function isShortText(text) {
  if (typeof text === "string") {
    return text.length <= MAX_SECTION_TEXT;
  }
  return (
    !isPlainObject(text) ||
    Object.values(text).every((value) => typeof value !== "string" || value.length <= MAX_SECTION_TEXT)
  );
}

/** The path of the first `label`, at any depth, that the server would refuse as too long. */
function longLabelPath(value, path) {
  if (Array.isArray(value)) {
    return value.reduce((found, item, index) => found ?? longLabelPath(item, `${path}[${index}]`), undefined);
  }
  if (!isPlainObject(value)) {
    return undefined;
  }
  return Object.entries(value).reduce(
    (found, [key, item]) =>
      found ?? (key === "label" && !isShortText(item) ? `${path}.label` : longLabelPath(item, `${path}.${key}`)),
    undefined,
  );
}

function settingsError(settings) {
  if (!Array.isArray(settings)) {
    return "`schema.settings` must be a list; an empty one for none";
  }
  for (const [index, setting] of settings.entries()) {
    if (!isPlainObject(setting)) {
      return `\`schema.settings[${index}]\` must be an object`;
    }
    if (typeof setting.type !== "string" || !setting.type) {
      return `\`schema.settings[${index}].type\` must be a non-empty string, got ${JSON.stringify(setting.type)}`;
    }
  }
  return undefined;
}

function schemaError(schema) {
  if (!isPlainObject(schema)) {
    return "`schema` must be an object";
  }
  if (schema.custom !== undefined) {
    return "`schema.custom` marks the theme's own section types";
  }
  if (schema.groups !== undefined || schema.static !== undefined) {
    return "`schema.groups` and `schema.static` are for the host's own header, footer and page sections, which the storefront renders itself";
  }
  const name = nameError(schema.name);
  if (name) {
    return name;
  }
  const settings = settingsError(schema.settings);
  if (settings) {
    return settings;
  }
  for (const key of ["targetTemplates", "blocks", "includeShared"]) {
    if (schema[key] !== undefined && !isStringList(schema[key])) {
      return `\`schema.${key}\` must be a list of non-empty strings`;
    }
  }
  if (schema.limit !== undefined && !(Number.isInteger(schema.limit) && schema.limit > 0)) {
    return "`schema.limit` must be a whole number above 0";
  }
  const label = longLabelPath(schema, "schema");
  return label ? `\`${label}\` must be at most ${MAX_SECTION_TEXT} characters` : undefined;
}

/** Why a declared Site Builder section or block is one the designer cannot show or the server refuses; undefined when it is not. */
export function siteBuilderSectionError(entry) {
  if (!isPlainObject(entry)) {
    return "must be an object";
  }
  if (typeof entry.type !== "string" || !entry.type) {
    return `\`type\` must be a non-empty string, got ${JSON.stringify(entry.type)}`;
  }
  if (entry.type.length > MAX_SECTION_TEXT) {
    return `\`type\` must be at most ${MAX_SECTION_TEXT} characters`;
  }
  if (!SECTION_KINDS.has(entry.kind)) {
    return `\`kind\` must be "section" or "block", got ${JSON.stringify(entry.kind)}`;
  }
  return schemaError(entry.schema);
}

/**
 * Why a section type cannot be the plugin's; undefined when it can. Pages store the type, so it must name the plugin, as
 * `<remote name>-<lowercase words>`; that part is checked when the remote name is given.
 */
export function siteBuilderSectionTypeError(type, remoteName) {
  if (type.startsWith(RESERVED_PREFIX)) {
    return `must not start with "${RESERVED_PREFIX}", kept for the theme's own section types`;
  }
  const prefix = `${remoteName}-`;
  if (remoteName !== undefined && (!type.startsWith(prefix) || !SECTION_NAME.test(type.slice(prefix.length)))) {
    return `must read "${prefix}<lowercase words joined by ->"`;
  }
  return undefined;
}
