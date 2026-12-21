import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { VcCheckbox } from "@/ui-kit/components/atoms";
import VcLineItem from "../line-item/vc-line-item.vue";
import VcLineItems from "./vc-line-items.vue";

type ResizeCallbackType = (entries: Array<{ contentRect: { width: number } }>) => void;

const listWidth = vi.hoisted(() => ({ value: 1000, resize: undefined as ResizeCallbackType | undefined }));

// jsdom has no ResizeObserver: report the first width of the mounted list. `resize` reports a later one.
vi.mock("@vueuse/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@vueuse/core")>()),
  useResizeObserver: (_target: unknown, callback: ResizeCallbackType) => {
    listWidth.resize = callback;
    callback([{ contentRect: { width: listWidth.value } }]);
  },
}));

const items: VcLineItemType[] = [
  { id: "line-1", name: "Fanta Mango Soda 6x330ml" },
  { id: "line-2", name: "Coca-Cola Zero 6x330ml" },
];

const global = {
  components: { VcLineItem, VcCheckbox },
  stubs: {
    VcButton: true,
    VcImage: true,
    VcProperty: true,
    VcProductPrice: true,
    VcProductTitle: true,
    VcInputDetails: true,
    VcTooltip: true,
  },
  mocks: {
    $t: (key: string, params?: { name?: string }) => (params?.name ? `${key}:${params.name}` : key),
  },
};

// jsdom has no layout: the fitted columns measure text off-screen, CHAR_WIDTH per character
const CHAR_WIDTH = 8;

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return { width: String(this.textContent).length * CHAR_WIDTH } as DOMRect;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("VcLineItems selection checkboxes", () => {
  it("names the header checkbox as select-all and each row checkbox after its item", () => {
    const wrapper = mount(VcLineItems, { props: { items, selectable: true }, global });

    const checkboxes = wrapper.findAll("[data-test-id^='vc-line-item']").map((input) => ({
      ariaLabel: input.attributes("aria-label"),
      name: input.attributes("name"),
    }));

    expect(checkboxes).toEqual([
      { ariaLabel: "ui_kit.accessibility.select_all_items", name: undefined },
      { ariaLabel: "ui_kit.accessibility.select_item:Fanta Mango Soda 6x330ml", name: undefined },
      { ariaLabel: "ui_kit.accessibility.select_item:Coca-Cola Zero 6x330ml", name: undefined },
    ]);

    wrapper.unmount();
  });
});

describe("VcLineItems fitted price columns", () => {
  const money = (amount: number) => ({ amount, formattedAmount: `$${amount}` }) as VcMoneyType;
  const pricedItems: VcLineItemType[] = [
    { id: "line-1", name: "Cheap", listPrice: money(1), actualPrice: money(1), extendedPrice: money(2) },
    { id: "line-2", name: "Dear", listPrice: money(9), actualPrice: money(9), extendedPrice: money(9) },
  ];

  let wrapper: ReturnType<typeof mountList> | undefined;

  function mountList(withHeader = true, extraCells = "") {
    return mount(VcLineItems, {
      props: { items: pricedItems, withPrice: true, withTotal: true, withHeader },
      slots: {
        "line-items": `
          <div class="vc-line-item__price" data-test-id="price-1"><span>$100.00</span></div>
          <div class="vc-line-item__total" data-test-id="total-1">$200.00</div>
          <div class="vc-line-item__price"><span>$15,500.00</span><span>$16,200.00</span></div>
          <div class="vc-line-item__total">$15,500.00</div>${extraCells}`,
      },
      global,
      attachTo: document.body,
    });
  }

  async function settle() {
    await nextTick();
    await vi.runAllTimersAsync();
    await flushPromises();
  }

  function fittedWidth(column: "price" | "total") {
    return (wrapper?.element as HTMLElement | undefined)?.style.getPropertyValue(`--line-items-fitted-${column}-width`);
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "setTimeout"] });
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    vi.useRealTimers();
  });

  it("sets each column to its widest value plus the 16px gap, the head label included", async () => {
    wrapper = mountList();
    await settle();

    // widest price text: head label "ui_kit.labels.price_per_item" (28 chars) beats "$15,500.00" (10)
    expect(fittedWidth("price")).toBe(`${28 * CHAR_WIDTH + 16}px`);
    // widest total text: head label "ui_kit.labels.total" (19 chars)
    expect(fittedWidth("total")).toBe(`${19 * CHAR_WIDTH + 16}px`);
  });

  it("widens the price column for a longer price, whatever the current width of the column", async () => {
    wrapper = mountList();
    await settle();

    wrapper.find("[data-test-id='price-1'] span").element.textContent = "$1,186,000,000,000,000,000.00";
    await settle();

    expect(fittedWidth("price")).toBe(`${29 * CHAR_WIDTH + 16}px`);
  });

  it("refits when the text of a total changes", async () => {
    wrapper = mountList();
    await settle();

    const totalText = wrapper.find("[data-test-id='total-1']").element.firstChild;
    if (!totalText) {
      throw new Error("total cell has no text");
    }
    totalText.textContent = "$1,186,000,000,000,000.00";
    await settle();

    expect(fittedWidth("total")).toBe(`${25 * CHAR_WIDTH + 16}px`);
  });

  it("leaves no measuring element on the page after a fit", async () => {
    wrapper = mountList();
    await settle();

    expect(fittedWidth("price")).not.toBe("");
    expect(document.body.querySelector(":scope > [aria-hidden='true']")).toBeNull();
  });

  it("leaves out a hidden cell, such as a deleted row's price", async () => {
    wrapper = mountList(
      true,
      `<div class="vc-line-item__price" style="visibility: hidden">$1,186,000,000,000,000,000,000.00</div>`,
    );
    await settle();

    expect(fittedWidth("price")).toBe(`${28 * CHAR_WIDTH + 16}px`);
  });

  it("refits when the list width changes, not when only its height does", async () => {
    wrapper = mountList();
    await settle();
    const measure = vi.mocked(HTMLElement.prototype.getBoundingClientRect);
    measure.mockClear();

    listWidth.resize?.([{ contentRect: { width: listWidth.value } }]);
    await settle();
    expect(measure).not.toHaveBeenCalled();

    listWidth.resize?.([{ contentRect: { width: listWidth.value - 200 } }]);
    await settle();
    expect(measure).toHaveBeenCalled();
  });

  it("leaves the kit widths when the list has no table head", async () => {
    wrapper = mountList(false);
    await settle();

    expect(fittedWidth("price")).toBe("");
    expect(fittedWidth("total")).toBe("");
  });
});
