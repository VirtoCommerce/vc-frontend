// @vitest-environment node
import { describe, expect, it } from "vitest";
import { getUncompilableKeys, toMessagesByFile } from "@/ui-kit/locales/locale-test-utils";
import type { LocaleMessageValue } from "vue-i18n";

// "quotes/de" → the module's messages for that locale.
const LOCALE_MESSAGES = toMessagesByFile(
  import.meta.glob<{ default: Record<string, LocaleMessageValue> }>("./*/locales/*.json", { eager: true }),
  (filePath) => filePath.slice("./".length, -".json".length).replace("/locales/", "/"),
);

describe("module locale messages", () => {
  it.each(Object.keys(LOCALE_MESSAGES))("%s compiles every message", (moduleLocale) => {
    expect(getUncompilableKeys(LOCALE_MESSAGES[moduleLocale])).toEqual([]);
  });
});
