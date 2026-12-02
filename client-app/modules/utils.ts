import { useLanguages } from "@/core/composables/useLanguages";
import { FALLBACK_LOCALE } from "@/core/constants";
import { registerLocaleLoader } from "@/core/locale-loaders";
import { Logger } from "@/core/utilities";
import { ignoreChunkLoadFailure } from "@/core/utilities/optional-chunk";
import type { ILanguage } from "@/core/types";
import type { I18n } from "@/i18n";
import type { LocaleMessageValue } from "vue-i18n";

// Only the file names, to tell whether a culture has its own file; the files themselves load lazily below.
const MODULE_LOCALE_FILES = new Set(Object.keys(import.meta.glob("./*/locales/*.json")));

export async function loadModuleLocale(i18n: I18n, moduleName: string): Promise<void> {
  const { currentLanguage } = useLanguages();

  // Re-load this module's messages on every runtime locale switch (e.g. the builder preview
  // applying the edited page's culture, VCST-5219), not just once at module init.
  registerLocaleLoader(`module:${moduleName}`, (i18nInstance: I18n, language: ILanguage) =>
    mergeModuleLocales(i18nInstance, moduleName, language),
  );

  await mergeModuleLocales(i18n, moduleName, currentLanguage.value);
}

async function mergeModuleLocales(i18n: I18n, moduleName: string, language?: ILanguage): Promise<void> {
  const { mergeLocalesMessages } = useLanguages();
  const locale = language?.twoLetterLanguageName || FALLBACK_LOCALE;
  // A culture with its own file (pt-BR.json) uses it; other cultures use the language file (pt.json).
  const cultureFile =
    language?.cultureName && MODULE_LOCALE_FILES.has(`./${moduleName}/locales/${language.cultureName}.json`)
      ? language.cultureName
      : locale;

  try {
    const [moduleFallbackMessages, moduleMessages] = await Promise.all<LocaleMessageValue[]>([
      locale !== FALLBACK_LOCALE
        ? import(`./${moduleName}/locales/${FALLBACK_LOCALE}.json`).catch((error) => {
            ignoreChunkLoadFailure(error);
            Logger.error(`Fallback locale: ${FALLBACK_LOCALE} for the module ${moduleName} not found`, error);

            return {};
          })
        : Promise.resolve({}),
      import(`./${moduleName}/locales/${cultureFile}.json`).catch((error) => {
        ignoreChunkLoadFailure(error);
        Logger.error(`Locale: ${cultureFile} for the module ${moduleName} not found`, error);

        return {};
      }),
    ]);

    mergeLocalesMessages(i18n, locale, moduleMessages);

    if (locale !== FALLBACK_LOCALE) {
      mergeLocalesMessages(i18n, FALLBACK_LOCALE, moduleFallbackMessages);
    }
  } catch (error) {
    Logger.error(`Error loading the ${moduleName} module locale: "${locale}"`, error);
  }
}
