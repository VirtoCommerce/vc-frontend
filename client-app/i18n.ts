import { createI18n as _createI18n } from "vue-i18n";
import { LOCALE_ID_REGEX } from "@/core/constants/locale";
import type { IntlDateTimeFormat, IntlNumberFormat, LocaleMessageValue, PluralizationRule } from "vue-i18n";

/**
 * Named date formats (`d(date, "short")`, `d(date, "long")`), shared by every locale. The options
 * only pick which fields to show; the month names, field order and 12/24-hour clock come from
 * `Intl` for the locale the format is registered under. vue-i18n looks a named format up by locale
 * key and formats with the key it found it under, so a locale without its own entry silently fell
 * back to `en` and rendered "Dec 17, 2026" in every language (VCST-6469). Registered for every
 * supported locale by `createI18n` and for a locale switched to at runtime by `applyLocale`.
 */
export const DEFAULT_DATETIME_FORMATS: IntlDateTimeFormat = {
  short: {
    year: "numeric",
    month: "short",
    day: "numeric",
  },
  long: {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  },
};

/**
 * Default per-locale number formats. Registered for the boot locale by `createI18n` and for every
 * locale switched to at runtime by `applyLocale` (see useLanguages), so prices/numbers always
 * format in the active culture instead of silently keeping the boot culture (VCST-5219).
 */
export function getDefaultNumberFormats(currency: string): IntlNumberFormat {
  return {
    decimal: {
      style: "decimal",
    },
    currency: {
      style: "currency",
      notation: "standard",
      currency,
    },
  };
}

/**
 * Slavic locales need four plural forms; vue-i18n's built-in rule is locale-blind
 * (`Math.min(n, 2)`), which renders e.g. "2 отзывов" instead of "2 отзыва". `Intl.PluralRules`
 * carries Unicode's CLDR plural data for every language, so the grammar is looked up instead of
 * hand-written: `rules.select(21)` → "one" → slot 1. Intl says WHAT a number is
 * ("one" / "few" / "many"); vue-i18n needs WHICH form to render (an index). This maps one onto
 * the other for our 4-form messages: none | one | few | many.
 */
const PLURAL_SLOT_BY_CATEGORY: Record<Intl.LDMLPluralRule, number> = {
  zero: 0,
  one: 1,
  two: 2,
  few: 2,
  many: 3,
  other: 3,
};

/**
 * vue-i18n's own rule, replicated: intlify passes it as `orgRule` on every render, but the rule
 * can also be called directly (e.g. in tests), where no `orgRule` is provided.
 */
function defaultPluralRule(choice: number, choicesLength: number): number {
  const count = Math.abs(choice);

  if (choicesLength === 2) {
    return count === 1 ? 0 : 1;
  }

  return Math.min(count, 2);
}

export function createIntlPluralRule(locale: string): PluralizationRule {
  const rules = new Intl.PluralRules(locale);

  return (choice, choicesLength, orgRule) => {
    // Messages with fewer than four forms predate this rule and may hardcode a literal "1" in
    // their singular slot (e.g. `pages.catalog.available_variations`), where grammar-aware
    // indexes (21 → "one") would render wrong text. Let vue-i18n pick exactly as it always has.
    if (choicesLength < 4) {
      return (orgRule ?? defaultPluralRule)(choice, choicesLength);
    }

    // Slot 0 is the "none" copy every 4-form message leads with; Intl itself files 0 under `many`.
    if (choice === 0) {
      return 0;
    }

    return PLURAL_SLOT_BY_CATEGORY[rules.select(choice)];
  };
}

export function createI18n(
  locale: string,
  currency: string,
  fallback?: { locale: string; message: Record<string, LocaleMessageValue> },
  supportedLocales?: string[],
) {
  // `locale` may originate from user-controlled input (e.g. a `?cultureName=` query param) and is
  // used below as a dynamic object key. Only accept a plain locale identifier, otherwise fall back,
  // so it can't inject an unexpected property name (CodeQL: remote property injection).
  const safeLocale = LOCALE_ID_REGEX.test(locale) ? locale : (fallback?.locale ?? "en");

  let fallbackMessage = {};
  if (fallback) {
    fallbackMessage = {
      [fallback.locale]: fallback.message,
    };
  }

  // vue-i18n matches `pluralRules` and `datetimeFormats` keys exactly against the locale a message
  // or format is resolved under: module and ui-kit messages live under two-letter codes ("ru")
  // while global ones live under the store culture name ("ru-RU"), so both spellings of every
  // supported language are needed.
  const pluralRules: Record<string, PluralizationRule> = {};
  const datetimeFormats: Record<string, IntlDateTimeFormat> = {};
  const localeKeys = new Set([safeLocale, ...(fallback ? [fallback.locale] : []), ...(supportedLocales ?? [])]);
  for (const localeKey of localeKeys) {
    try {
      pluralRules[localeKey] = createIntlPluralRule(localeKey);
      datetimeFormats[localeKey] = DEFAULT_DATETIME_FORMATS;
    } catch {
      // `Intl.PluralRules` throws on malformed language tags; a misconfigured culture name must
      // not break boot — that locale just keeps vue-i18n's defaults, as before this feature.
    }
  }

  return _createI18n({
    legacy: false,
    datetimeFormats,
    fallbackLocale: fallback?.locale,
    messages: {
      ...fallbackMessage,
    },
    fallbackWarn: false,
    missingWarn: false,
    pluralRules,
    numberFormats: {
      [safeLocale]: getDefaultNumberFormats(currency),
    },
  });
}
// eslint-disable-next-line @typescript-eslint/naming-convention
export type I18n = ReturnType<typeof createI18n>;
