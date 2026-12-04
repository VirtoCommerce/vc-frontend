<template>
  <div ref="rootElement" class="vc-line-items" :style="fittedColumnWidths">
    <div class="vc-line-items__container">
      <!-- table header -->
      <div v-if="withHeader" class="vc-line-items__head">
        <VcCheckbox
          v-if="selectable"
          :aria-label="$t('ui_kit.accessibility.select_all_items')"
          :model-value="isAllItemsSelected"
          :indeterminate="isSomeItemsSelected"
          class="vc-line-items__checkbox"
          test-id="vc-line-items-head-checkbox"
          @change="($event) => selectAllItems($event as boolean)"
        />

        <div class="vc-line-items__product">
          {{ $t("ui_kit.labels.product") }}
        </div>

        <div
          v-if="showProperties"
          :class="[
            'vc-line-items__properties',
            {
              'vc-line-items__properties--wide': !showPrice,
            },
          ]"
        >
          {{ $t("ui_kit.labels.properties") }}
        </div>

        <div v-if="showPrice" class="vc-line-items__price">
          {{ $t("ui_kit.labels.price_per_item") }}
        </div>

        <div v-if="$slots.titles" class="vc-line-items__slot" :style="{ width: slotWidth }">
          <slot name="titles" />
        </div>

        <div v-if="showTotal" class="vc-line-items__total">
          {{ $t("ui_kit.labels.total") }}
        </div>

        <div v-if="removable" class="vc-line-items__removable"></div>
      </div>

      <!-- table body -->
      <div v-if="items.length || $slots['line-items']" class="vc-line-items__body">
        <slot name="line-items">
          <VcLineItem
            v-for="item in items"
            :key="item.id"
            :image-url="item.imageUrl"
            :name="item.name"
            :route="item.route"
            :properties="item.properties"
            :list-price="item.listPrice"
            :actual-price="item.actualPrice"
            :total="item.extendedPrice"
            :list-total="item.listTotal"
            :with-image="showImage"
            :with-properties="showProperties"
            :with-price="showPrice"
            :with-total="showTotal"
            :disabled="disabled"
            :deleted="item.deleted"
            :removable="removable"
            :selectable="selectable"
            :selected="selectable && selectedItemIds?.includes(item.id)"
            :browser-target="browserTarget"
            :show-placed-price="item.showPlacedPrice"
            :data-product-sku="item.sku"
            @select="($event) => selectSingleItem(item.id, $event)"
            @remove="() => removeSingleItem(item.id)"
            @link-click="$emit('linkClick', item)"
          >
            <template #before>
              <slot name="before-content" v-bind="{ item }" />
            </template>

            <template v-if="$slots.default" #default>
              <div ref="slotElements">
                <slot v-bind="{ item }" />
              </div>
            </template>

            <template #after>
              <slot name="after-content" v-bind="{ item }" />
            </template>

            <template #after-image>
              <slot name="after-image" v-bind="{ item }" />
            </template>

            <template #after-title>
              <slot name="after-title" v-bind="{ item }" />
            </template>
          </VcLineItem>
        </slot>
      </div>

      <slot name="after-items" />

      <!-- table footer -->
      <div v-if="selectable || withSubtotal" class="vc-line-items__foot">
        <template v-if="selectable">
          <VcButton
            class="vc-line-items__button vc-line-items__button--desktop"
            color="secondary"
            variant="outline"
            size="xs"
            :disabled="!selectedItemIds.length"
            @click="removeSelectedItems"
          >
            {{ $t("ui_kit.buttons.remove_selected") }}
          </VcButton>

          <VcButton
            class="vc-line-items__button vc-line-items__button--mobile"
            color="secondary"
            size="xs"
            variant="outline"
            @click="removeAllItems"
          >
            {{ $t("ui_kit.buttons.remove_all") }}
          </VcButton>
        </template>

        <div v-if="withSubtotal" class="vc-line-items__subtotal">
          <span class="vc-line-items__subtotal-label">{{ $t("ui_kit.labels.subtotal") }}:</span>

          <span class="vc-line-items__subtotal-sum">
            {{
              $n(
                calculatedSubtotal,
                subtotalCurrencyCode ? { key: "currency", currency: subtotalCurrencyCode } : "currency",
              )
            }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts" generic="T extends VcLineItemType">
import { useEventListener, useMutationObserver, useResizeObserver } from "@vueuse/core";
import { intersection, map, sumBy } from "lodash-es";
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watchEffect } from "vue";

export interface IEmits<T extends VcLineItemType> {
  (event: "remove:items", value: string[]): void;
  (event: "select:items", value: { itemIds: string[]; selected: boolean }): void;
  (event: "linkClick", value: T): void;
}

export interface IProps<T extends VcLineItemType> {
  disabled?: boolean;
  readonly?: boolean;
  removable?: boolean;
  items?: T[];
  sharedSelectedItemIds?: string[];
  selectable?: boolean;
  withImage?: boolean;
  withProperties?: boolean;
  withPrice?: boolean;
  withTotal?: boolean;
  withSubtotal?: boolean;
  withHeader?: boolean;
  browserTarget?: BrowserTargetType;
  /** Currency code used to format the subtotal (e.g. for foreign-currency groups). Defaults to the app currency. */
  subtotalCurrencyCode?: string;
}

const emit = defineEmits<IEmits<T>>();

const props = withDefaults(defineProps<IProps<T>>(), {
  items: () => [],
  withHeader: true,
  browserTarget: "_blank",
});

const slotElements = ref<HTMLElement[]>([]);
const slotWidth = ref<string>("");

/** Room between a fitted price column and the column before it. */
const FITTED_COLUMN_GAP = 16;
const PRICE_CELLS = ".vc-line-items__price, .vc-line-item__price";
const TOTAL_CELLS = ".vc-line-items__total, .vc-line-item__total";

const rootElement = useTemplateRef<HTMLElement>("rootElement");
const priceColumnWidth = ref<number>(0);
const totalColumnWidth = ref<number>(0);

// Private: VcLineItem reads them under its public --vc-line-item-*-width tokens and caps them at the kit widths.
const fittedColumnWidths = computed(() => ({
  "--line-items-fitted-price-width": priceColumnWidth.value ? `${priceColumnWidth.value}px` : undefined,
  "--line-items-fitted-total-width": totalColumnWidth.value ? `${totalColumnWidth.value}px` : undefined,
}));

const showImage = computed(() => props.withImage && props.items.some((item) => item.imageUrl));
const showProperties = computed(() => props.withProperties && props.items.some((item) => item.properties?.length));
const showPrice = computed(() => props.withPrice && props.items.some((item) => item.listPrice || item.actualPrice));
const showTotal = computed(() => props.withTotal && hasTotal.value);

const hasTotal = computed(() => props.items.some((item) => item.extendedPrice));

const calculatedSubtotal = computed<number>(() =>
  hasTotal.value
    ? sumBy(
        props.items.filter((item) => selectedItemIds.value.includes(item.id) && item.extendedPrice),
        (item) => item.extendedPrice!.amount,
      )
    : 0,
);

const itemIds = computed(() => map(props.items, "id"));
const selectedItemIds = computed(() =>
  props.sharedSelectedItemIds ? intersection(props.sharedSelectedItemIds, itemIds.value) : itemIds.value,
);
const isAllItemsSelected = computed(() => selectedItemIds.value.length === props.items.length);
const isSomeItemsSelected = computed(
  () => selectedItemIds.value.length > 0 && selectedItemIds.value.length < props.items.length,
);

function selectSingleItem(itemId: string, value: boolean) {
  emit("select:items", { itemIds: [itemId], selected: value });
}

function selectAllItems(value: boolean) {
  emit("select:items", { itemIds: itemIds.value, selected: value });
}

function removeSingleItem(itemId: string) {
  emit("remove:items", [itemId]);
}

function removeSelectedItems() {
  emit("remove:items", selectedItemIds.value);
}

function removeAllItems() {
  emit("remove:items", itemIds.value);
}

watchEffect(() => {
  slotWidth.value = slotElements.value[0] ? `${slotElements.value[0].clientWidth}px` : "";
});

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
    // a cell of a nested list belongs to that list; a hidden cell is not part of this layout
    if (cell.closest(".vc-line-items") !== root || getComputedStyle(cell).display === "none") {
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
 */
function fitPriceColumns() {
  const root = rootElement.value;
  const head = root?.querySelector<HTMLElement>(":scope > .vc-line-items__container > .vc-line-items__head");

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

// container width switches between the table and the card layout
useResizeObserver(rootElement, scheduleFit);
useMutationObserver(rootElement, onListMutation, { childList: true, subtree: true, characterData: true });
// fonts change the width of the same text: a design, preset or dark switch on <html>, a web font that finished loading
useMutationObserver(document.documentElement, scheduleFit, {
  attributes: true,
  attributeFilter: ["class", "data-design", "data-preset"],
});
useEventListener(document.fonts, "loadingdone", scheduleFit);

onMounted(scheduleFit);

onBeforeUnmount(() => {
  cancelAnimationFrame(fitFrame);
});
</script>

<style lang="scss">
.vc-line-items {
  --subtotal-color: var(--vc-line-items-subtotal-color, theme("colors.neutral.900"));

  @apply @container;

  &__container {
    @container (width > theme("containers.2xl")) {
      @apply border rounded-[--vc-radius] divide-y;
    }
  }

  &__head {
    @apply hidden;

    @container (width > theme("containers.2xl")) {
      @apply flex items-center gap-3 py-0.5 px-4 min-h-[2.75rem] text-sm font-bold;
    }
  }

  &__product {
    @apply flex-grow;
  }

  &__properties {
    @apply flex-none;

    @container (width > theme("containers.2xl")) {
      @apply w-40;
    }

    @container (width > theme("containers.4xl")) {
      @apply w-[11.875rem];
    }

    &--wide {
      @container (width > theme("containers.4xl")) {
        @apply w-[15.5rem];
      }
    }
  }

  &__price {
    @apply hidden;

    @container (width > theme("containers.4xl")) {
      @apply flex-none block w-[var(--vc-line-item-price-width,min(var(--line-items-fitted-price-width,8.25rem),8.25rem))] text-end;
    }
  }

  &__total {
    @apply text-end;

    @container (width > theme("containers.2xl")) {
      @apply shrink-0 w-[var(--vc-line-item-total-width,min(var(--line-items-fitted-total-width,6.5rem),6.5rem))];
    }

    @container (width > theme("containers.4xl")) {
      @apply w-[var(--vc-line-item-total-width,min(var(--line-items-fitted-total-width,8.625rem),8.625rem))];
    }
  }

  &__removable {
    @apply w-7;
  }

  &__body {
    @apply flex flex-col gap-4;

    @container (width > theme("containers.2xl")) {
      @apply gap-0 space-y-0 divide-y;

      &:first-child {
        @apply rounded-t-[inherit];
      }

      &:last-child {
        @apply rounded-b-[inherit];
      }
    }
  }

  &__foot {
    @apply flex justify-end py-2.5;

    @container (width > theme("containers.2xl")) {
      @apply px-3;
    }

    &:empty {
      @apply hidden;
    }
  }

  &__button {
    @apply me-1;

    &--mobile {
      @container (width > theme("containers.2xl")) {
        @apply hidden;
      }
    }

    &--desktop {
      @apply hidden;

      @container (width > theme("containers.2xl")) {
        @apply inline-block;
      }
    }
  }

  &__subtotal {
    @apply ms-auto justify-self-end flex items-center gap-2 text-[--subtotal-color];
  }

  &__subtotal-label {
    @apply text-xs font-bold;
  }

  &__subtotal-sum {
    @apply text-base font-black;
  }
}
</style>
