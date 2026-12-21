import { useHead } from "@unhead/vue";
import { useI18n } from "vue-i18n";
import { useBrandProfile } from "./useBrandProfile";

/** One `useHead` key, so a page that prints as a document can put its own text in the same footer. */
export const PRINT_PAGE_FOOTER_KEY = "print-page-footer";

const PAGE_PLACEHOLDER = "\u0000page\u0000";
const PAGES_PLACEHOLDER = "\u0000pages\u0000";
const COUNTERS: Record<string, string> = {
  [PAGE_PLACEHOLDER]: "counter(page)",
  [PAGES_PLACEHOLDER]: "counter(pages)",
};

/** A CSS string literal: a backslash, a quote, a line break or `<` can't end the string or the `<style>`. */
export function toCssString(value: string): string {
  const escaped = value.replace(/[\\"<]|\r\n|\r|\n/g, (char) => {
    if (char === "\\" || char === '"') {
      return `\\${char}`;
    }
    return char === "<" ? String.raw`\3C ` : String.raw`\A `;
  });

  return `"${escaped}"`;
}

/** A translated "Page {page} of {pages}" as a CSS `content` value with the page counters in place. */
export function toPageNumberContent(text: string): string {
  return text
    .split(new RegExp(`(${PAGE_PLACEHOLDER}|${PAGES_PLACEHOLDER})`))
    .filter(Boolean)
    .map((part) => COUNTERS[part] ?? toCssString(part))
    .join(" ");
}

/** Builds the `@page` footer: `left` in the bottom-left box, the page number in the bottom-right one. */
export function toPrintPageFooterCss(left: string | undefined, pageNumberText: string): string {
  const leftBox = left ? `@bottom-left { content: ${toCssString(left)}; }` : "";

  return `@media print { @page { ${leftBox} @bottom-right { content: ${toPageNumberContent(pageNumberText)}; } } }`;
}

/** The printed sheet's footer: the store name on the left, "Page X of Y" on the right. */
export function usePrintPageFooter() {
  const { t } = useI18n();
  const { storeName } = useBrandProfile();

  return useHead({
    style: () => [
      {
        key: PRINT_PAGE_FOOTER_KEY,
        textContent: toPrintPageFooterCss(
          storeName.value?.trim(),
          t("common.labels.print_page_number", { page: PAGE_PLACEHOLDER, pages: PAGES_PLACEHOLDER }),
        ),
      },
    ],
  });
}
