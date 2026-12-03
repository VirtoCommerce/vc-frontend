import { describe, expect, it } from "vitest";
import { createI18n } from "@/i18n";

// Every locale file of the storefront: the theme's, the UI kit's and each module's.
const LOCALE_FILES = {
  ...import.meta.glob<{ default: Record<string, unknown> }>("../locales/*.json", { eager: true }),
  ...import.meta.glob<{ default: Record<string, unknown> }>("./ui-kit/locales/*.json", { eager: true }),
  ...import.meta.glob<{ default: Record<string, unknown> }>("./modules/*/locales/*.json", { eager: true }),
};

function keysOf(messages: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(messages).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return value && typeof value === "object" ? keysOf(value as Record<string, unknown>, path) : [path];
  });
}

describe("locale messages", () => {
  // vue-i18n reads a bare "@" as the start of a linked message ("@:key"); a literal one must be written {'@'}.
  // A message that does not compile makes t() throw, so the text never shows (e.g. the sign-up email error).
  it.each(Object.entries(LOCALE_FILES))("every message in %s compiles", (path, { default: messages }) => {
    // eslint-disable-next-line sonarjs/null-dereference -- false positive: an Object.entries key is always a string
    const locale = (path.split("/").pop() ?? path).replace(".json", "");
    const i18n = createI18n(locale, "USD");
    i18n.global.setLocaleMessage(locale, messages);
    i18n.global.locale.value = locale;

    const broken = keysOf(messages).filter((key) => {
      try {
        i18n.global.t(key, { count: 1 });
        return false;
      } catch {
        return true;
      }
    });

    expect(broken).toEqual([]);
  });
});
