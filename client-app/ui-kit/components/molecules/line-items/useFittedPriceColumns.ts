import { useEventListener, useMutationObserver, useResizeObserver } from "@vueuse/core";
import { computed, onBeforeUnmount, ref } from "vue";
import type { Ref } from "vue";

/** Room between a fitted price column and the column before it. */
const FITTED_COLUMN_GAP = 16;
const PRICE_CELLS = ".vc-line-items__price, .vc-line-item__price";
const TOTAL_CELLS = ".vc-line-items__total, .vc-line-item__total";

/** Everything that changes how wide a run of text renders, copied from the text's own element. */
const TEXT_WIDTH_PROPERTIES = [
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "font-stretch",
  "font-variant",
  "font-feature-settings",
  "font-variation-settings",
  "font-kerning",
  "letter-spacing",
  "word-spacing",
  "text-transform",
] as const;

type ColumnType = "price" | "total";

/** A run of text in a cell, with the text styles of its element read before anything is measured. */
interface ITextRun {
  column: ColumnType;
  line: Element;
  text: string;
  styles: Record<(typeof TEXT_WIDTH_PROPERTIES)[number], string>;
}

/**
 * Text in one block (with its inline children) is one line; blocks (actual and list price) are separate lines.
 * Reads only, so collecting every cell costs one style calculation.
 */
function collectTextRuns(root: HTMLElement, selector: string, column: ColumnType): ITextRun[] {
  const runs: ITextRun[] = [];

  root.querySelectorAll<HTMLElement>(selector).forEach((cell) => {
    const cellStyle = getComputedStyle(cell);

    // a cell of a nested list belongs to that list; a hidden cell (a deleted row's price) is not part of this layout
    if (cell.closest(".vc-line-items") !== root || cellStyle.display === "none" || cellStyle.visibility === "hidden") {
      return;
    }

    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);

    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.replace(/\s+/g, " ").trim();
      const parent = node.parentElement;

      if (!text || !parent) {
        continue;
      }

      let line: Element = parent;
      while (line !== cell && getComputedStyle(line).display === "inline" && line.parentElement) {
        line = line.parentElement;
      }

      const style = getComputedStyle(parent);
      const styles = Object.fromEntries(
        TEXT_WIDTH_PROPERTIES.map((property) => [property, style.getPropertyValue(property)]),
      ) as ITextRun["styles"];

      runs.push({ column, line, text, styles });
    }
  });

  return runs;
}

/**
 * Widths the runs need on one line, measured off-screen and all at once (one layout): the price column has no
 * `truncate`, so text that no longer fits wraps inside the column, and its laid-out lines would never measure wider
 * than the column.
 */
function measureTextRuns(runs: ITextRun[]): number[] {
  const measure = document.createElement("div");
  measure.setAttribute("aria-hidden", "true");
  measure.style.cssText = "position:fixed;top:0;left:-9999px;visibility:hidden;pointer-events:none";

  const spans = runs.map(({ text, styles }) => {
    const span = document.createElement("span");
    span.style.cssText = "display:block;width:max-content;white-space:pre";
    Object.entries(styles).forEach(([property, value]) => span.style.setProperty(property, value));
    span.textContent = text;
    return span;
  });

  measure.append(...spans);
  document.body.append(measure);
  const widths = spans.map((span) => span.getBoundingClientRect().width);
  measure.remove();

  return widths;
}

function getColumnWidth(runs: ITextRun[], widths: number[], column: ColumnType): number {
  const lines = new Map<Element, number>();

  runs.forEach((run, index) => {
    if (run.column === column) {
      lines.set(run.line, (lines.get(run.line) ?? 0) + widths[index]);
    }
  });

  const widest = Math.max(0, ...lines.values());
  return widest ? Math.ceil(widest) + FITTED_COLUMN_GAP : 0;
}

/**
 * The kit widths of Price per item and Total are sized for the biggest prices. Each list narrows them to its own
 * widest value, the head label included, and the title column gets the room left over. VcLineItem caps them at the
 * kit widths, so a list never gives the title less room than before. Only the table layout (head visible) has
 * these columns.
 *
 * Returns the `:style` for the list root: private variables that VcLineItem reads under its public
 * `--vc-line-item-*-width` tokens.
 */
export function useFittedPriceColumns(rootElement: Ref<HTMLElement | null>, headElement: Ref<HTMLElement | null>) {
  const priceColumnWidth = ref(0);
  const totalColumnWidth = ref(0);

  function fitPriceColumns() {
    const root = rootElement.value;
    const head = headElement.value;

    if (!root || !head || getComputedStyle(head).display === "none") {
      priceColumnWidth.value = 0;
      totalColumnWidth.value = 0;
      return;
    }

    const runs = [...collectTextRuns(root, PRICE_CELLS, "price"), ...collectTextRuns(root, TOTAL_CELLS, "total")];
    const widths = measureTextRuns(runs);

    priceColumnWidth.value = getColumnWidth(runs, widths, "price");
    totalColumnWidth.value = getColumnWidth(runs, widths, "total");
  }

  let fitFrame = 0;

  function scheduleFit() {
    if (fitFrame) {
      return;
    }

    fitFrame = requestAnimationFrame(() => {
      fitFrame = 0;
      fitPriceColumns();
    });
  }

  /** Rows added or removed, or the text of a price or total changed (quantity, currency). Other text is left alone. */
  function onListMutation(records: MutationRecord[]) {
    const touchesPrices = records.some(
      ({ type, target }) =>
        type === "childList" ||
        !!(target.parentElement?.closest(PRICE_CELLS) ?? target.parentElement?.closest(TOTAL_CELLS)),
    );

    if (touchesPrices) {
      scheduleFit();
    }
  }

  let observedWidth = 0;

  // the first notification fits the mounted list; after that only a width change (table <-> card layout) refits:
  // a height change alone would measure the same text again
  useResizeObserver(rootElement, ([entry]) => {
    const width = entry?.contentRect.width ?? 0;

    if (width !== observedWidth) {
      observedWidth = width;
      scheduleFit();
    }
  });
  useMutationObserver(rootElement, onListMutation, { childList: true, subtree: true, characterData: true });
  // fonts change the width of the same text: a design, preset or dark switch on <html>, a web font that finished loading
  useMutationObserver(document.documentElement, scheduleFit, {
    attributes: true,
    attributeFilter: ["class", "data-design", "data-preset"],
  });
  useEventListener(document.fonts, "loadingdone", scheduleFit);

  onBeforeUnmount(() => {
    cancelAnimationFrame(fitFrame);
  });

  return computed(() => ({
    "--line-items-fitted-price-width": priceColumnWidth.value ? `${priceColumnWidth.value}px` : undefined,
    "--line-items-fitted-total-width": totalColumnWidth.value ? `${totalColumnWidth.value}px` : undefined,
  }));
}
