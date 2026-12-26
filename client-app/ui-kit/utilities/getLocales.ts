import { Logger } from "./logger";
import { ignoreChunkLoadFailure } from "./optional-chunk";
import type { LocaleMessageValue } from "vue-i18n";

// A glob, not `import(`../locales/${locale}.json`)`: Vite leaves an import with variables in node_modules as it is,
// so an app that installs the kit as a package would load no messages.
const LOCALES = import.meta.glob<LocaleMessageValue>("../locales/*.json", { import: "default" });

/** A culture with its own file ("pt-BR") loads it; any other culture loads its language's file ("pt-PT" → "pt"). */
function loadLocale(locale: string | undefined): Promise<LocaleMessageValue> {
  const load = LOCALES[`../locales/${locale}.json`] ?? LOCALES[`../locales/${locale?.split("-")[0]}.json`];

  return load ? load() : Promise.reject(new Error(`No UI Kit locale file for "${locale}"`));
}

export async function getLocales(
  fallbackLocale: string,
  locale?: string,
): Promise<{ messages: LocaleMessageValue; fallbackMessages: LocaleMessageValue }> {
  try {
    const [fallbackMessages, messages] = await Promise.all<LocaleMessageValue[]>([
      locale !== fallbackLocale
        ? loadLocale(fallbackLocale).catch((error) => {
            ignoreChunkLoadFailure(error);
            Logger.error(`Fallback locale: ${fallbackLocale} for the UI Kit not found`, error);

            return {};
          })
        : Promise.resolve({}),
      loadLocale(locale).catch((error) => {
        ignoreChunkLoadFailure(error);
        Logger.error(`Locale: ${locale} for the UI Kit not found`, error);

        return {};
      }),
    ]);
    return {
      messages,
      fallbackMessages,
    };
  } catch (e) {
    Logger.error(`Error loading the UI Kit locale: "${locale}"`, e);
    return {
      messages: {},
      fallbackMessages: {},
    };
  }
}
