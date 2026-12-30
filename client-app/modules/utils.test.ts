import { describe, expect, it, vi } from "vitest";
import { loadModuleLocale } from "./utils";
import type { ILanguage } from "@/core/types";
import type { I18n } from "@/i18n";

const mergeLocalesMessages = vi.fn();
const currentLanguage = { value: undefined as ILanguage | undefined };

vi.mock("@/core/composables/useLanguages", () => ({
  useLanguages: () => ({ currentLanguage, mergeLocalesMessages }),
}));

vi.mock("@/core/locale-loaders", () => ({ registerLocaleLoader: vi.fn() }));

function language(cultureName: string, twoLetterLanguageName: string): ILanguage {
  return { cultureName, twoLetterLanguageName } as ILanguage;
}

function mergedUnder(locale: string): Record<string, unknown> | undefined {
  return mergeLocalesMessages.mock.calls.find(([, name]) => name === locale)?.[2] as Record<string, unknown>;
}

describe("loadModuleLocale", () => {
  it("merges a culture's own file under the two-letter key", async () => {
    mergeLocalesMessages.mockClear();
    currentLanguage.value = language("pt-BR", "pt");

    await loadModuleLocale({} as I18n, "news");

    expect(mergedUnder("pt")).toEqual(await import("./news/locales/pt-BR.json"));
  });

  it("merges the language file for a culture without its own file", async () => {
    mergeLocalesMessages.mockClear();
    currentLanguage.value = language("pt-PT", "pt");

    await loadModuleLocale({} as I18n, "news");

    expect(mergedUnder("pt")).toEqual(await import("./news/locales/pt.json"));
  });
});
