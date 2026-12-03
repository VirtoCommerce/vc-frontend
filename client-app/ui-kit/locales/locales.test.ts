// @vitest-environment node
import { describe, expect, it } from "vitest";
import { getUncompilableKeys, toMessagesByFile } from "./locale-test-utils";
import type { LocaleMessageValue } from "vue-i18n";

const LOCALE_MESSAGES = toMessagesByFile(
  import.meta.glob<{ default: Record<string, LocaleMessageValue> }>("./*.json", { eager: true }),
);

describe("UI kit locale messages", () => {
  it.each(Object.keys(LOCALE_MESSAGES))("%s compiles every message", (locale) => {
    expect(getUncompilableKeys(LOCALE_MESSAGES[locale])).toEqual([]);
  });
});
