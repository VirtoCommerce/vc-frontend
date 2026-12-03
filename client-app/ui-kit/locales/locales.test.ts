// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createI18n } from "vue-i18n";
import type { LocaleMessageValue } from "vue-i18n";

const LOCALE_MESSAGES: Record<string, Record<string, LocaleMessageValue>> = Object.fromEntries(
  Object.entries(import.meta.glob<{ default: Record<string, LocaleMessageValue> }>("./*.json", { eager: true })).map(
    ([filePath, module]) => [filePath.slice(filePath.lastIndexOf("/") + 1, -".json".length), module.default],
  ),
);

function getLeafKeys(messages: object, prefix = ""): string[] {
  return Object.entries(messages).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === "object" && value !== null ? getLeafKeys(value as object, path) : [path];
  });
}

describe("UI kit locale messages", () => {
  // A literal "@" starts a linked message, so an unescaped one (not `{'@'}`) makes `t()` throw.
  it.each(Object.keys(LOCALE_MESSAGES))("%s compiles every message", (locale) => {
    const i18n = createI18n({ legacy: false, locale, messages: { [locale]: LOCALE_MESSAGES[locale] } });

    const failing = getLeafKeys(LOCALE_MESSAGES[locale]).filter((key) => {
      try {
        i18n.global.t(key);
        return false;
      } catch {
        return true;
      }
    });

    expect(failing).toEqual([]);
  });
});
