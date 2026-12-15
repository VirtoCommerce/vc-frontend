// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createI18n, createIntlPluralRule, DEFAULT_DATETIME_FORMATS } from "./i18n";
import { getUncompilableKeys } from "./ui-kit/locales/locale-test-utils";

const RU_REVIEWS = "нет отзывов | {n} отзыв | {n} отзыва | {n} отзывов";
const PL_REVIEWS = "brak opinii | {n} opinia | {n} opinie | {n} opinii";

describe("createIntlPluralRule (ru)", () => {
  it.each([
    [0, "нет отзывов"],
    [1, "1 отзыв"],
    [2, "2 отзыва"],
    [3, "3 отзыва"],
    [4, "4 отзыва"],
    [5, "5 отзывов"],
    [11, "11 отзывов"],
    [12, "12 отзывов"],
    [14, "14 отзывов"],
    [21, "21 отзыв"],
    [22, "22 отзыва"],
    [25, "25 отзывов"],
    [101, "101 отзыв"],
    [111, "111 отзывов"],
    [112, "112 отзывов"],
    [114, "114 отзывов"],
    [121, "121 отзыв"],
    [211, "211 отзывов"],
  ])("renders correct form for %i", (count, expected) => {
    const i18n = createI18n("ru", "USD");
    i18n.global.setLocaleMessage("ru", { reviews: RU_REVIEWS });
    i18n.global.locale.value = "ru";

    expect(i18n.global.t("reviews", count)).toBe(expected);
  });

  it("keeps legacy three-form messages on the default vue-i18n convention", () => {
    // Slot layout must stay identical to `dev`: existing 3-form messages hardcode a literal "1"
    // in their middle form, so a grammar-aware index for 21 would render wrong text.
    const rule = createIntlPluralRule("ru");

    expect(rule(0, 3)).toBe(0);
    expect(rule(1, 3)).toBe(1);
    expect(rule(2, 3)).toBe(2);
    expect(rule(5, 3)).toBe(2);
    expect(rule(21, 3)).toBe(2);
    expect(rule(111, 3)).toBe(2);
  });

  it("keeps legacy two-form messages on the default vue-i18n convention", () => {
    const i18n = createI18n("ru", "USD");
    i18n.global.setLocaleMessage("ru", { results: "результат | результатов" });
    i18n.global.locale.value = "ru";

    expect(i18n.global.t("results", 1)).toBe("результат");
    expect(i18n.global.t("results", 5)).toBe("результатов");
    expect(i18n.global.t("results", 0)).toBe("результатов");
  });
});

describe("createIntlPluralRule (pl)", () => {
  it.each([
    [0, "brak opinii"],
    [1, "1 opinia"],
    [2, "2 opinie"],
    [4, "4 opinie"],
    [5, "5 opinii"],
    [12, "12 opinii"],
    [14, "14 opinii"],
    [21, "21 opinii"],
    [22, "22 opinie"],
    [25, "25 opinii"],
  ])("renders correct form for %i", (count, expected) => {
    const i18n = createI18n("pl", "USD");
    i18n.global.setLocaleMessage("pl", { reviews: PL_REVIEWS });
    i18n.global.locale.value = "pl";

    expect(i18n.global.t("reviews", count)).toBe(expected);
  });

  it("keeps legacy two-form messages on the default vue-i18n convention", () => {
    const i18n = createI18n("pl", "USD");
    i18n.global.setLocaleMessage("pl", { results: "wynik | wyników" });
    i18n.global.locale.value = "pl";

    expect(i18n.global.t("results", 1)).toBe("wynik");
    expect(i18n.global.t("results", 5)).toBe("wyników");
    expect(i18n.global.t("results", 0)).toBe("wyników");
  });
});

describe("plural rules with full culture names", () => {
  // The app's active locale is the store culture name ("ru-RU"), while vue-i18n matches
  // `pluralRules` keys exactly against the locale a message was resolved under.

  it("applies the rule to messages stored under the culture name (global messages)", () => {
    const i18n = createI18n("ru-RU", "USD", undefined, ["ru-RU", "ru"]);
    i18n.global.setLocaleMessage("ru-RU", { reviews: RU_REVIEWS });
    i18n.global.locale.value = "ru-RU";

    expect(i18n.global.t("reviews", 2)).toBe("2 отзыва");
    expect(i18n.global.t("reviews", 21)).toBe("21 отзыв");
  });

  it("applies the rule to messages stored under the two-letter code (module messages)", () => {
    const i18n = createI18n("ru-RU", "USD", { locale: "en", message: {} }, ["ru-RU", "ru"]);
    i18n.global.setLocaleMessage("ru", { reviews: RU_REVIEWS });
    i18n.global.locale.value = "ru-RU";

    expect(i18n.global.t("reviews", 2)).toBe("2 отзыва");
    expect(i18n.global.t("reviews", 21)).toBe("21 отзыв");
  });

  it("survives a malformed culture name, keeping the rules of valid ones", () => {
    const i18n = createI18n("ru-RU", "USD", undefined, ["not a locale!", "ru-RU"]);
    i18n.global.setLocaleMessage("ru-RU", { reviews: RU_REVIEWS });
    i18n.global.locale.value = "ru-RU";

    expect(i18n.global.t("reviews", 21)).toBe("21 отзыв");
  });
});

type LocaleFileType = { pages: { catalog: { variations_button: string } } };

const LOCALE_MESSAGES: Record<string, LocaleFileType> = Object.fromEntries(
  Object.entries(import.meta.glob<{ default: LocaleFileType }>("../locales/*.json", { eager: true })).map(
    ([filePath, module]) => [filePath.slice(filePath.lastIndexOf("/") + 1, -".json".length), module.default],
  ),
);

describe("storefront locale messages", () => {
  it.each(Object.keys(LOCALE_MESSAGES))("%s compiles every message", (locale) => {
    expect(getUncompilableKeys(LOCALE_MESSAGES[locale])).toEqual([]);
  });
});

function renderVariationsButton(locale: string, count: number): string {
  const i18n = createI18n(locale, "USD", undefined, [locale]);
  i18n.global.setLocaleMessage(locale, LOCALE_MESSAGES[locale]);
  i18n.global.locale.value = locale;

  return i18n.global.t("pages.catalog.variations_button", count);
}

describe("catalog variations_button message", () => {
  // `check-locales` compares key presence only, so nothing else stops a locale from losing its forms.
  it.each(Object.keys(LOCALE_MESSAGES))("%s carries a zero, a singular and a plural form", (locale) => {
    expect(LOCALE_MESSAGES[locale].pages.catalog.variations_button.split(" | ").length).toBeGreaterThanOrEqual(3);
  });

  it.each([
    [0, "No variations"],
    [1, "1 variation"],
    [2, "2 variations"],
  ])("renders the English form for %i", (count, expected) => {
    expect(renderVariationsButton("en", count)).toBe(expected);
  });

  it.each([
    [0, "Нет вариаций"],
    [1, "1 вариация"],
    [2, "2 вариации"],
    [5, "5 вариаций"],
    [21, "21 вариация"],
  ])("renders the Russian form for %i", (count, expected) => {
    expect(renderVariationsButton("ru", count)).toBe(expected);
  });

  it.each([
    [0, "Brak wariantów"],
    [1, "1 wariant"],
    [2, "2 warianty"],
    [5, "5 wariantów"],
    [22, "22 warianty"],
  ])("renders the Polish form for %i", (count, expected) => {
    expect(renderVariationsButton("pl", count)).toBe(expected);
  });
});

describe("named date formats", () => {
  // Noon UTC, so the calendar day is the same in every time zone the suite may run in.
  const DATE = new Date(Date.UTC(2026, 11, 17, 12, 5, 9));
  const FORMAT_NAMES = Object.keys(DEFAULT_DATETIME_FORMATS);
  // The store culture names and the two-letter codes app-runner registers for every supported language.
  const SUPPORTED_LOCALES = [
    ["en-US", "en"],
    ["de-DE", "de"],
    ["es-ES", "es"],
    ["fi-FI", "fi"],
    ["fr-FR", "fr"],
    ["it-IT", "it"],
    ["ja-JP", "ja"],
    ["nb-NO", "nb"],
    ["pl-PL", "pl"],
    ["pt-PT", "pt"],
    ["pt-BR", "pt"],
    ["ru-RU", "ru"],
    ["sv-SE", "sv"],
    ["zh-CN", "zh"],
  ];

  function formatDate(locale: string, format: string): string {
    const i18n = createI18n(locale, "USD", { locale: "en", message: {} }, SUPPORTED_LOCALES.flat());
    i18n.global.locale.value = locale;

    return i18n.global.d(DATE, format);
  }

  function formatEnglish(format: string): string {
    return new Intl.DateTimeFormat("en", DEFAULT_DATETIME_FORMATS[format]).format(DATE);
  }

  it.each(SUPPORTED_LOCALES.flat().flatMap((locale) => FORMAT_NAMES.map((format) => [locale, format])))(
    "formats %s with the locale's own conventions for %s",
    (locale, format) => {
      expect(formatDate(locale, format)).toBe(
        new Intl.DateTimeFormat(locale, DEFAULT_DATETIME_FORMATS[format]).format(DATE),
      );
    },
  );

  it.each(
    ["de-DE", "es-ES", "fr-FR", "it-IT", "ja-JP", "pl-PL", "pt-PT", "pt-BR", "ru-RU", "zh-CN"].flatMap((locale) =>
      FORMAT_NAMES.map((format) => [locale, format]),
    ),
  )("does not render %s in English (%s)", (locale, format) => {
    expect(formatDate(locale, format)).not.toBe(formatEnglish(format));
  });

  it.each([
    ["ru-RU", "дек"],
    ["ru", "дек"],
    ["fr-FR", "déc"],
    ["pl-PL", "gru"],
    ["pt-BR", "dez"],
    ["pt", "dez"],
  ])("names the month in %s (%s)", (locale, month) => {
    expect(formatDate(locale, "short")).toContain(month);
  });

  it.each(["pt-PT", "pt-BR", "ru-RU", "fr-FR"])("uses a 24-hour clock for the long format in %s", (locale) => {
    expect(formatDate(locale, "long")).not.toMatch(/AM|PM/);
  });

  it("keeps the 12-hour clock in English", () => {
    expect(formatDate("en-US", "long")).toMatch(/AM|PM/);
  });

  it("registers the formats for a locale that is not in the supported list", () => {
    const i18n = createI18n("fr-FR", "USD", { locale: "en", message: {} });
    i18n.global.locale.value = "fr-FR";

    expect(i18n.global.d(DATE, "short")).toContain("déc");
  });
});
