import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { VcCheckbox } from "@/ui-kit/components/atoms";
import VcLineItem from "../line-item/vc-line-item.vue";
import VcLineItems from "./vc-line-items.vue";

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
  });
});

describe("VcLineItems fitted price columns", () => {
  const CHAR_WIDTH = 8;
  const money = (amount: number) => ({ amount, formattedAmount: `$${amount}` }) as VcMoneyType;
  const pricedItems: VcLineItemType[] = [
    { id: "line-1", name: "Cheap", listPrice: money(1), actualPrice: money(1), extendedPrice: money(2) },
    { id: "line-2", name: "Dear", listPrice: money(9), actualPrice: money(9), extendedPrice: money(9) },
  ];

  // jsdom has no layout: one line per text node, CHAR_WIDTH per character
  function rectsOfText(this: Range) {
    const width = this.toString().trim().length * CHAR_WIDTH;
    return width ? [{ top: 0, left: 0, right: width, width }] : [];
  }

  function mountList(withHeader = true) {
    return mount(VcLineItems, {
      props: { items: pricedItems, withPrice: true, withTotal: true, withHeader },
      slots: {
        "line-items": `
          <div class="vc-line-item__price" data-test-id="price-1">$100.00</div>
          <div class="vc-line-item__total" data-test-id="total-1">$200.00</div>
          <div class="vc-line-item__price">$15,500.00</div>
          <div class="vc-line-item__total">$15,500.00</div>`,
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

  function fittedWidth(wrapper: ReturnType<typeof mountList>, column: "price" | "total") {
    return (wrapper.element as HTMLElement).style.getPropertyValue(`--fitted-${column}-width`);
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "setTimeout"] });
    Object.defineProperty(Range.prototype, "getClientRects", { configurable: true, value: rectsOfText });
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("sets each column to its widest value plus the 16px gap, the head label included", async () => {
    const wrapper = mountList();
    await settle();

    // widest price text: head label "ui_kit.labels.price_per_item" (28 chars) beats "$15,500.00" (10)
    expect(fittedWidth(wrapper, "price")).toBe(`${28 * CHAR_WIDTH + 16}px`);
    // widest total text: head label "ui_kit.labels.total" (19 chars)
    expect(fittedWidth(wrapper, "total")).toBe(`${19 * CHAR_WIDTH + 16}px`);
  });

  it("refits when the text of a total changes", async () => {
    const wrapper = mountList();
    await settle();

    wrapper.find("[data-test-id='total-1']").element.firstChild!.textContent = "$1,186,000,000,000,000.00";
    await settle();

    expect(fittedWidth(wrapper, "total")).toBe(`${25 * CHAR_WIDTH + 16}px`);
  });

  it("leaves the kit widths when the list has no table head", async () => {
    const wrapper = mountList(false);
    await settle();

    expect(fittedWidth(wrapper, "price")).toBe("");
    expect(fittedWidth(wrapper, "total")).toBe("");
  });
});
