// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createI18n } from "@/i18n";
import type { LocaleMessageValue } from "vue-i18n";

// "quotes/de" → the module's messages for that locale.
const LOCALE_MESSAGES: Record<string, Record<string, LocaleMessageValue>> = Object.fromEntries(
  Object.entries(
    import.meta.glob<{ default: Record<string, LocaleMessageValue> }>("./*/locales/*.json", { eager: true }),
  ).map(([filePath, module]) => [
    filePath.slice("./".length, -".json".length).replace("/locales/", "/"),
    module.default,
  ]),
);

function getLeafKeys(messages: object, prefix = ""): string[] {
  return Object.entries(messages).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === "object" && value !== null ? getLeafKeys(value as object, path) : [path];
  });
}

describe("module locale messages", () => {
  // A literal "@" starts a linked message, so an unescaped one (not `{'@'}`) makes `t()` throw.
  it.each(Object.keys(LOCALE_MESSAGES))("%s compiles every message", (moduleLocale) => {
    const locale = moduleLocale.slice(moduleLocale.lastIndexOf("/") + 1);
    const i18n = createI18n(locale, "USD", undefined, [locale]);
    i18n.global.setLocaleMessage(locale, LOCALE_MESSAGES[moduleLocale]);
    i18n.global.locale.value = locale;

    const failing = getLeafKeys(LOCALE_MESSAGES[moduleLocale]).filter((key) => {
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
