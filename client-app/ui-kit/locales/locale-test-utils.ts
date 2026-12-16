import { createI18n } from "vue-i18n";
import type { LocaleMessageValue } from "vue-i18n";

const PROBE_LOCALE = "probe";

function getLeafKeys(messages: object, prefix = ""): string[] {
  return Object.entries(messages).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === "object" && value !== null ? getLeafKeys(value as object, path) : [path];
  });
}

/**
 * Keys of the messages vue-i18n cannot compile, so `t()` throws on them. A literal "@" starts a linked
 * message and must be written `{'@'}`; `check-locales` only compares keys and does not see it.
 */
export function getUncompilableKeys(messages: object): string[] {
  const i18n = createI18n({
    legacy: false,
    locale: PROBE_LOCALE,
    messages: { [PROBE_LOCALE]: messages as Record<string, LocaleMessageValue> },
  });

  return getLeafKeys(messages).filter((key) => {
    try {
      i18n.global.t(key);
      return false;
    } catch {
      return true;
    }
  });
}

/** `import.meta.glob(..., { eager: true })` of locale files → messages by file name without `.json`. */
export function toMessagesByFile(
  files: Record<string, { default: Record<string, LocaleMessageValue> }>,
  getName: (filePath: string) => string = (filePath) => filePath.slice(filePath.lastIndexOf("/") + 1, -".json".length),
): Record<string, Record<string, LocaleMessageValue>> {
  return Object.fromEntries(Object.entries(files).map(([filePath, module]) => [getName(filePath), module.default]));
}
