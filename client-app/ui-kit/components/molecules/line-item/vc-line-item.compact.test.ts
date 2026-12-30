import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, nextTick, onMounted, reactive } from "vue";
import { createI18n } from "vue-i18n";
import { VcPriceDisplay, VcProperty } from "@/ui-kit/components/atoms";
import {
  VcActionMenu,
  VcButton,
  VcLineItem,
  VcLineItems,
  VcMenuItem,
  VcProductPrice,
  VcProductProperties,
} from "@/ui-kit/components/molecules";
import { POPOVER_HOST_ID } from "@/ui-kit/constants";
import en from "@/ui-kit/locales/en.json";
import { Logger } from "@/ui-kit/utilities";
import type { VueWrapper } from "@vue/test-utils";

const i18n = createI18n({ legacy: false, locale: "en", messages: { en } });

const LIST_PRICE: VcMoneyType = { amount: 10, formattedAmount: "$10.00" };
const ACTUAL_PRICE: VcMoneyType = { amount: 9, formattedAmount: "$9.00" };
const TOTAL: VcMoneyType = { amount: 18, formattedAmount: "$18.00" };
const LIST_TOTAL: VcMoneyType = { amount: 20, formattedAmount: "$20.00" };
const PRICED = { withPrice: true, listPrice: LIST_PRICE };

const MENU_WARNING =
  '[VcLineItem] `#menu` shows only in the compact card: set `mobile-view="compact"` on the VcLineItems around the row.';
const QUANTITY_WARNING =
  "[VcLineItem] A compact `readonly` list shows the row's `quantity`, and this row has none: it keeps its default slot. Pass `:quantity` to the row, or `quantity` in the list's `items`.";

const controlMounted = vi.fn();
const onRemove = vi.fn();

const TestControl = defineComponent({
  setup: () => onMounted(controlMounted),
  template: '<input data-test-id="control" />',
});

const CONTROL = "<TestControl />";
const STATUS = '<template #status><i v-if="state.status">In stock</i></template>';
const MENU = '<template #menu><VcMenuItem v-if="state.menu" data-test-id="save">Save</VcMenuItem></template>';

const ROW = (slots: string) =>
  `<VcLineItem v-for="n in state.rows" :key="n" v-bind="state.row" @remove="onRemove">${slots}</VcLineItem>`;

const global = {
  plugins: [i18n],
  stubs: { VcIcon: true, VcImage: true, VcCheckbox: true, VcProductTitle: true },
  // The kit's components find each other by their global names.
  components: {
    TestControl,
    VcActionMenu,
    VcButton,
    VcLineItem,
    VcLineItems,
    VcMenuItem,
    VcPriceDisplay,
    VcProductPrice,
    VcProductProperties,
    VcProperty,
  },
};

let popoverHost: HTMLElement;

enableAutoUnmount(afterEach);

beforeEach(() => {
  popoverHost = document.createElement("div");
  popoverHost.id = POPOVER_HOST_ID;
  document.body.appendChild(popoverHost);
  vi.spyOn(Logger, "warn").mockImplementation(() => undefined);
  controlMounted.mockClear();
  onRemove.mockClear();
});

afterEach(() => {
  popoverHost.remove();
  vi.restoreAllMocks();
});

function createState(list: Record<string, unknown>, row: Record<string, unknown>) {
  const listProps: Record<string, unknown> = { mobileView: "compact", ...list };

  return reactive({
    list: listProps,
    row: { name: "Eye Bolt", ...row },
    rows: 1,
    status: true,
    menu: true,
  });
}

function mountTemplate(template: string, state: ReturnType<typeof createState>) {
  return mount(defineComponent({ setup: () => ({ state, onRemove }), template }), { attachTo: document.body, global });
}

function mountRow({ list = {}, row = {}, slots = "" } = {}) {
  const state = createState(list, row);
  const wrapper = mountTemplate(
    `<VcLineItems v-bind="state.list"><template #line-items>${ROW(slots)}</template></VcLineItems>`,
    state,
  );

  return { state, wrapper };
}

function find(wrapper: VueWrapper, testId: string) {
  return wrapper.find(`[data-test-id="${testId}"]`);
}

function getModifiers(wrapper: VueWrapper) {
  return wrapper
    .getComponent(VcLineItem)
    .get("div")
    .classes()
    .flatMap((name) => /^vc-line-item--(.+)$/.exec(name)?.[1] ?? []);
}

function getCompactProperties(wrapper: VueWrapper) {
  return wrapper.getComponent(VcProductProperties).findAllComponents(VcProperty);
}

function getSpoken(element: Element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const texts: string[] = [];

  while (walker.nextNode()) {
    const text = walker.currentNode.textContent?.trim();

    if (text && !walker.currentNode.parentElement?.closest("[aria-hidden='true']")) {
      texts.push(text);
    }
  }

  return texts;
}

async function openMenu(wrapper: VueWrapper) {
  await wrapper.getComponent(VcActionMenu).get("button").trigger("click");
  await nextTick();
}

function findInMenu(testId: string) {
  return popoverHost.querySelector<HTMLButtonElement>(
    `[data-test-id="${testId}"] button, button[data-test-id="${testId}"]`,
  );
}

describe("VcLineItem quantity in a compact list", () => {
  it("shows the quantity with the price in a readonly list, and the name of both to screen readers", () => {
    const { wrapper } = mountRow({ list: { readonly: true }, row: { ...PRICED, quantity: 2 }, slots: CONTROL });
    const unitPrice = find(wrapper, "line-item-unit-price");

    expect(unitPrice.get("[aria-hidden='true']").text()).toBe("2 ×");
    expect(getSpoken(unitPrice.element)).toEqual(["Quantity: 2", "Price per item", "$10.00"]);
    expect(getModifiers(wrapper)).toContain("with-quantity");
  });

  it.each([false, true])("spells the quantity out when there is no price, withPrice %s", (withPrice) => {
    const { wrapper } = mountRow({ list: { readonly: true }, row: { withPrice, quantity: 2 }, slots: CONTROL });

    expect(find(wrapper, "line-item-unit-price").text()).toBe("Quantity: 2");
  });

  it("formats the quantity for the locale, with a price and without one", () => {
    const priced = mountRow({ list: { readonly: true }, row: { ...PRICED, quantity: 1000 }, slots: CONTROL });
    const unpriced = mountRow({ list: { readonly: true }, row: { quantity: 1000 }, slots: CONTROL });
    const unitPrice = find(priced.wrapper, "line-item-unit-price");

    expect(getSpoken(unitPrice.element)).toContain("Quantity: 1,000");
    expect(unitPrice.get("[aria-hidden='true']").text()).toBe("1,000 ×");
    expect(find(unpriced.wrapper, "line-item-unit-price").text()).toBe("Quantity: 1,000");
  });

  it("shows a zero quantity", () => {
    const { wrapper } = mountRow({ list: { readonly: true }, row: { quantity: 0 }, slots: CONTROL });

    expect(find(wrapper, "line-item-unit-price").text()).toBe("Quantity: 0");
  });

  it.each([undefined, null])("keeps the default slot when the quantity is %s", (quantity) => {
    const { wrapper } = mountRow({ list: { readonly: true }, row: { quantity }, slots: CONTROL });

    expect(find(wrapper, "line-item-unit-price").exists()).toBe(false);
    expect(find(wrapper, "control").exists()).toBe(true);
    expect(getModifiers(wrapper)).not.toContain("with-quantity");
  });

  it("shows no quantity in an editable list", () => {
    const { wrapper } = mountRow({ row: { ...PRICED, quantity: 2 }, slots: CONTROL });

    expect(getSpoken(find(wrapper, "line-item-unit-price").element)).toEqual(["Price per item", "$10.00"]);
    expect(find(wrapper, "control").exists()).toBe(true);
    expect(getModifiers(wrapper)).not.toContain("with-quantity");
  });

  it("shows no quantity or price for a deleted item", () => {
    const row = { ...PRICED, quantity: 2, deleted: true };
    const { wrapper } = mountRow({ list: { readonly: true }, row, slots: CONTROL });

    expect(find(wrapper, "line-item-unit-price").exists()).toBe(false);
  });

  it("shows the list's `#after-content` under a deleted item", () => {
    const state = createState({ items: [{ id: "1", name: "Eye Bolt", deleted: true }] }, {});
    const wrapper = mountTemplate(
      '<VcLineItems v-bind="state.list"><template #after-content><p data-test-id="notice">No longer available</p></template></VcLineItems>',
      state,
    );

    expect(getModifiers(wrapper)).toContain("mobile-view--compact");
    expect(find(wrapper, "notice").text()).toBe("No longer available");
  });

  it("follows the list when it changes after mount", async () => {
    const { state, wrapper } = mountRow({ list: { mobileView: "default" }, row: { quantity: 2 }, slots: CONTROL });

    expect(getModifiers(wrapper)).toEqual([]);

    state.list.mobileView = "compact";
    await nextTick();
    expect(getModifiers(wrapper)).toContain("mobile-view--compact");
    expect(find(wrapper, "line-item-unit-price").exists()).toBe(false);

    state.list.readonly = true;
    await nextTick();
    expect(find(wrapper, "line-item-unit-price").text()).toBe("Quantity: 2");
  });
});

describe("VcLineItem compact price and properties", () => {
  it.each([
    { layout: "compact card", place: ".vc-line-item__unit-price", showPlacedPrice: false, actualPrice: LIST_PRICE },
    { layout: "compact card", place: ".vc-line-item__unit-price", showPlacedPrice: true, actualPrice: ACTUAL_PRICE },
    { layout: "wide row", place: ".vc-line-item__price", showPlacedPrice: false, actualPrice: LIST_PRICE },
    { layout: "wide row", place: ".vc-line-item__price", showPlacedPrice: true, actualPrice: ACTUAL_PRICE },
  ])(
    "shows $actualPrice.formattedAmount in the $layout when showPlacedPrice is $showPlacedPrice",
    ({ place, showPlacedPrice, actualPrice }) => {
      const { wrapper } = mountRow({ row: { ...PRICED, actualPrice: ACTUAL_PRICE, showPlacedPrice } });
      const price = wrapper.get(place).getComponent(VcProductPrice);

      expect(price.props("listPrice")).toEqual(LIST_PRICE);
      expect(price.props("actualPrice")).toEqual(actualPrice);
    },
  );

  it("shows a placed price that has no list price", () => {
    const { wrapper } = mountRow({ row: { withPrice: true, showPlacedPrice: true, actualPrice: ACTUAL_PRICE } });

    expect(getSpoken(find(wrapper, "line-item-unit-price").element)).toEqual(["Price per item", "$9.00"]);
  });

  it.each([
    { showPlacedPrice: false, listPrice: LIST_TOTAL },
    { showPlacedPrice: true, listPrice: TOTAL },
  ])("compares the total with $listPrice.formattedAmount when showPlacedPrice is $showPlacedPrice", (expected) => {
    const { wrapper } = mountRow({
      row: { withTotal: true, total: TOTAL, listTotal: LIST_TOTAL, showPlacedPrice: expected.showPlacedPrice },
    });
    const total = wrapper.getComponent(VcProductPrice);

    expect(total.props("listPrice")).toEqual(expected.listPrice);
    expect(total.props("actualPrice")).toEqual(TOTAL);
  });

  const PROPERTIES = { withProperties: true, properties: [{ name: "size", label: "Size", value: "M6" }] };
  const VENDOR = { vendor: { name: "Acme" } };
  const SIZE = { label: "Size", value: "M6" };
  const ACME = { label: "Vendor", value: "Acme" };

  it.each([
    { title: "the properties", row: PROPERTIES, expected: [SIZE] },
    { title: "the vendor", row: { ...PRICED, ...VENDOR }, expected: [ACME] },
    {
      title: "the vendor alone when the properties are off",
      row: { ...PROPERTIES, withProperties: false, ...PRICED, ...VENDOR },
      expected: [ACME],
    },
    { title: "the properties and the vendor", row: { ...PROPERTIES, ...VENDOR }, expected: [SIZE, ACME] },
  ])("groups $title", ({ row, expected }) => {
    const { wrapper } = mountRow({ row });

    expect(
      getCompactProperties(wrapper).map((property) => ({
        label: property.get(".vc-property__label").text(),
        value: property.get(".vc-property__value").text(),
      })),
    ).toEqual(expected);
  });

  it.each([
    { title: "mutes", state: { deleted: true }, expected: [true, true] },
    { title: "mutes", state: { disabled: true }, expected: [true, true] },
    { title: "does not mute", state: {}, expected: [false, false] },
  ])("$title the properties and the vendor of a row with $state", ({ state, expected }) => {
    const { wrapper } = mountRow({ row: { ...PROPERTIES, ...VENDOR, ...state } });

    expect(
      getCompactProperties(wrapper).map((property) => property.classes().includes("vc-property--disabled")),
    ).toEqual(expected);
  });

  it("renders no properties block without properties and vendor", () => {
    const { wrapper } = mountRow({ row: { withProperties: true } });

    expect(wrapper.findComponent(VcProductProperties).exists()).toBe(false);
  });
});

describe("VcLineItem compact menu", () => {
  it("names the menu after the product and removes the item once", async () => {
    const { wrapper } = mountRow({ row: { removable: true }, slots: MENU });

    expect(wrapper.getComponent(VcActionMenu).get("button").attributes("aria-label")).toBe("Actions for Eye Bolt");

    await openMenu(wrapper);
    expect([...popoverHost.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent?.trim())).toEqual([
      "Save",
      "Remove",
    ]);

    findInMenu("remove-item-menu-item")?.click();
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it("disables Remove in a disabled row", async () => {
    const { wrapper } = mountRow({ row: { removable: true, disabled: true } });

    await openMenu(wrapper);

    expect(findInMenu("remove-item-menu-item")?.disabled).toBe(true);
  });

  it("keeps the menu of a deleted row", async () => {
    const { wrapper } = mountRow({ row: { removable: true, deleted: true } });

    await openMenu(wrapper);
    findInMenu("remove-item-menu-item")?.click();

    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it("shows no menu button when the row is not removable and the menu's content is off", async () => {
    const { state, wrapper } = mountRow({ slots: MENU });

    expect(wrapper.getComponent(VcActionMenu).find("button").exists()).toBe(true);

    state.menu = false;
    await nextTick();

    expect(wrapper.find("[aria-haspopup='menu']").exists()).toBe(false);
  });

  it("moves focus to the next row's menu button on ArrowDown", async () => {
    const { state, wrapper } = mountRow({ row: { removable: true } });
    state.rows = 2;
    await nextTick();
    const [first, second] = wrapper.findAll<HTMLButtonElement>("[aria-haspopup='menu']");

    first.element.focus();
    await first.trigger("keydown", { key: "ArrowDown" });

    expect(document.activeElement).toBe(second.element);
  });
});

describe("VcLineItem image actions", () => {
  const AFTER_IMAGE = '<template #after-image><button data-test-id="image-action">Save</button></template>';

  it("marks a compact row with a menu, so its card hides the image actions", () => {
    const { wrapper } = mountRow({ slots: AFTER_IMAGE + MENU });

    expect(getModifiers(wrapper)).toContain("with-menu");
  });

  it("keeps the mark when the menu's content is off", async () => {
    const { state, wrapper } = mountRow({ slots: AFTER_IMAGE + MENU });

    state.menu = false;
    await nextTick();

    expect(getModifiers(wrapper)).toContain("with-menu");
  });

  it("leaves the image actions of a compact row without a menu", () => {
    const { wrapper } = mountRow({ row: { removable: true }, slots: AFTER_IMAGE });

    expect(getModifiers(wrapper)).toContain("mobile-view--compact");
    expect(getModifiers(wrapper)).not.toContain("with-menu");
    expect(find(wrapper, "image-action").exists()).toBe(true);
  });

  it("leaves the image actions of a row that is not compact", () => {
    const { wrapper } = mountRow({ list: { mobileView: "default" }, slots: AFTER_IMAGE + MENU });

    expect(getModifiers(wrapper)).toEqual([]);
    expect(find(wrapper, "image-action").exists()).toBe(true);
  });
});

describe("VcLineItem status", () => {
  it.each(["default", "compact"])("shows the status in a list with mobileView %s", async (mobileView) => {
    const { state, wrapper } = mountRow({ list: { mobileView }, slots: CONTROL + STATUS });

    expect(find(wrapper, "line-item-status").text()).toBe("In stock");

    state.status = false;
    await nextTick();

    expect(find(wrapper, "line-item-status").exists()).toBe(false);
  });

  it.each(["default", "compact"])(
    "keeps the control when a status appears later, mobileView %s",
    async (mobileView) => {
      const { state, wrapper } = mountRow({ list: { mobileView }, slots: CONTROL + STATUS });
      state.status = false;
      await nextTick();
      controlMounted.mockClear();

      state.status = true;
      await nextTick();

      expect(find(wrapper, "line-item-status").exists()).toBe(true);
      expect(controlMounted).not.toHaveBeenCalled();
    },
  );
});

describe("VcLineItem lower part of the compact card", () => {
  const TOTALED = { withTotal: true, total: TOTAL };
  const OFF = '<i v-if="false">Off</i>';

  it.each([
    { title: "nothing", row: {}, slots: "", expected: ["mobile-row-empty"] },
    { title: "content that is off", row: {}, slots: OFF, expected: ["mobile-row-empty"] },
    { title: "a price", row: PRICED, slots: "", expected: [] },
    { title: "a control", row: {}, slots: CONTROL, expected: [] },
    { title: "a status alone", row: {}, slots: STATUS, expected: [] },
    { title: "a total alone", row: TOTALED, slots: "", expected: [] },
    { title: "a price and a total", row: { ...PRICED, ...TOTALED }, slots: "", expected: ["with-meta"] },
    { title: "a control and a status", row: {}, slots: CONTROL + STATUS, expected: ["with-meta"] },
    {
      title: "a deleted item with a control",
      row: { deleted: true },
      slots: CONTROL,
      expected: ["total-first", "mobile-row-empty"],
    },
    {
      title: "a deleted item with a total",
      row: { deleted: true, ...TOTALED },
      slots: CONTROL,
      expected: ["total-first"],
    },
    {
      title: "a deleted item with a total and a status",
      row: { deleted: true, ...TOTALED },
      slots: CONTROL + STATUS,
      expected: ["total-first", "with-meta"],
    },
    {
      title: "a readonly row with a total",
      list: { readonly: true },
      row: { ...PRICED, ...TOTALED, quantity: 2 },
      slots: CONTROL,
      expected: ["with-quantity", "total-first"],
    },
    {
      title: "a readonly row with a total and a status",
      list: { readonly: true },
      row: { ...PRICED, ...TOTALED, quantity: 2 },
      slots: CONTROL + STATUS,
      expected: ["with-quantity", "total-first", "with-meta"],
    },
  ])("marks the lines for $title", ({ list, row, slots, expected }) => {
    const { wrapper } = mountRow({ list, row, slots });

    expect(getModifiers(wrapper).filter((name) => !["mobile-view--compact", "deleted"].includes(name))).toEqual(
      expected,
    );
  });
});

describe("VcLineItem warnings", () => {
  it("reports a menu in a list that is not compact once for all its rows", async () => {
    const { state } = mountRow({ list: { mobileView: "default" }, slots: MENU });
    state.rows = 3;
    await nextTick();

    expect(vi.mocked(Logger.warn).mock.calls).toEqual([[MENU_WARNING]]);
  });

  it("reports a menu in a row without a list", () => {
    mountTemplate(ROW(MENU), createState({}, {}));

    expect(vi.mocked(Logger.warn).mock.calls).toEqual([[MENU_WARNING]]);
  });

  it("reports a missing quantity in a readonly list once for all its rows", async () => {
    const { state } = mountRow({ list: { readonly: true }, slots: CONTROL });
    state.rows = 3;
    await nextTick();

    expect(vi.mocked(Logger.warn).mock.calls).toEqual([[QUANTITY_WARNING]]);
  });

  it("reports a missing quantity when the list becomes readonly", async () => {
    const { state } = mountRow({ slots: CONTROL });
    expect(Logger.warn).not.toHaveBeenCalled();

    state.list.readonly = true;
    await nextTick();

    expect(vi.mocked(Logger.warn).mock.calls).toEqual([[QUANTITY_WARNING]]);
  });

  it.each([
    { title: "a row with a quantity", list: { readonly: true }, row: { quantity: 2 }, slots: CONTROL },
    { title: "a deleted row", list: { readonly: true }, row: { deleted: true }, slots: CONTROL },
    { title: "a row without a default slot", list: { readonly: true }, row: {}, slots: "" },
    { title: "an editable list", list: {}, row: {}, slots: CONTROL + MENU },
    { title: "a readonly list that is not compact", list: { mobileView: "default", readonly: true }, slots: CONTROL },
  ])("reports nothing for $title", ({ list, row, slots }) => {
    mountRow({ list, row, slots });

    expect(Logger.warn).not.toHaveBeenCalled();
  });
});
