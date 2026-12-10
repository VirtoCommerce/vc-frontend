import { describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { useLanguageSwitch } from "./useLanguageSwitch";
import type { ILanguage } from "@/core/types";

const storeLanguages = ref<ILanguage[]>([]);

vi.mock("@/core/composables/useLanguages", () => ({ useLanguages: () => ({ supportedLanguages: storeLanguages }) }));
vi.mock("@/core/api/graphql/slugInfo/queries/getSlugInfo", () => ({ getSlugInfo: vi.fn() }));
vi.mock("@/shared/broadcast/composables/useBroadcast", () => ({ useBroadcast: () => ({ emit: vi.fn() }) }));

function nameOf(nativeName: string, twoLetterLanguageName = ""): string {
  return useLanguageSwitch().getLanguageName({ nativeName, twoLetterLanguageName } as ILanguage);
}

describe("useLanguageSwitch: getLanguageName", () => {
  it("drops the region in brackets from the native name", () => {
    expect(nameOf("Deutsch (Deutschland)")).toBe("Deutsch");
  });

  it("keeps a region in full-width brackets", () => {
    expect(nameOf("中文（中国）")).toBe("中文（中国）");
  });

  it("keeps the region when the store has another culture of the language", () => {
    storeLanguages.value = [
      { cultureName: "pt-BR", twoLetterLanguageName: "pt", nativeName: "português (Brasil)" },
      { cultureName: "pt-PT", twoLetterLanguageName: "pt", nativeName: "português (Portugal)" },
      { cultureName: "de-DE", twoLetterLanguageName: "de", nativeName: "Deutsch (Deutschland)" },
    ] as ILanguage[];

    expect(nameOf("português (Brasil)", "pt")).toBe("português (Brasil)");
    expect(nameOf("Deutsch (Deutschland)", "de")).toBe("Deutsch");

    storeLanguages.value = [];
  });
});
