import { DOMWrapper, enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { PropertyType, PropertyValueTypes } from "@/core/api/graphql/types";
import { setGlobals } from "@/core/globals";
import { createI18n } from "@/i18n";
import { uiKit } from "@/ui-kit";
import { VcButton, VcInput } from "@/ui-kit/components/molecules";
import uiKitMessages from "@/ui-kit/locales/en.json";
import enMessages from "../../../../../../locales/en.json";
import OptionsList from "../options-list.vue";
import type { ConfigurationSectionType } from "@/core/api/graphql/types";
import type { VueWrapper } from "@vue/test-utils";

enableAutoUnmount(afterEach);

interface IOptionFixture {
  id: string;
  name: string;
  properties?: Record<string, string>;
  price?: number;
  listPrice?: number;
}

const SECTION_NAME = "section-1";
const NONE_ID = "__none__";
const DESKTOP_WIDTH = 1280;
const MOBILE_WIDTH = 500;

const OPTIONS: IOptionFixture[] = [
  { id: "p1", name: "Alpha", properties: { Brand: "Acme", Rim: "16" }, price: 0 },
  { id: "p2", name: "Bravo", properties: { Brand: "Acme", Rim: "17" }, price: 30 },
  { id: "p3", name: "Charlie", properties: { Brand: "Zeta", Rim: "17" }, price: 10, listPrice: 15 },
  { id: "p4", name: "Delta", properties: { Brand: "Zeta", Rim: "18" }, price: 20 },
];

function money(amount: number) {
  return { amount, formattedAmount: `$${amount.toFixed(2)}` };
}

function createOption({ id, name, properties = {}, price = 0, listPrice = price }: IOptionFixture) {
  return {
    id: `option-${id}`,
    isDefault: false,
    quantity: 1,
    salePrice: money(price),
    listPrice: money(listPrice),
    product: {
      id,
      name,
      imgSrc: "",
      properties: Object.entries(properties).map(([propertyName, value]) => ({
        id: propertyName,
        name: propertyName,
        label: propertyName,
        value,
        hidden: false,
        multivalue: false,
        propertyType: PropertyType.Product,
        propertyValueType: PropertyValueTypes.ShortText,
      })),
    },
  };
}

function createSection(isRequired = true, options = OPTIONS) {
  return {
    id: "section-1",
    name: "Tyres",
    type: "Product",
    isRequired,
    allowCustomText: false,
    allowTextOptions: false,
    options: options.map(createOption),
  } as unknown as ConfigurationSectionType;
}

function isMaxQuery(kind: string | undefined): boolean {
  return kind === "max";
}

const mediaQueryListeners = new Set<() => void>();

function matchesQuery(query: string): boolean {
  const [, kind, value] = /\((min|max)-width:\s*([\d.]+)px\)/.exec(query) ?? [];

  return kind === "min" ? window.innerWidth >= Number(value) : isMaxQuery(kind) && window.innerWidth <= Number(value);
}

function setViewport(width: number): void {
  window.innerWidth = width;
  mediaQueryListeners.clear();
  window.matchMedia = (query: string) => ({
    matches: matchesQuery(query),
    media: query,
    onchange: null,
    addEventListener: (_type: string, listener: EventListener) => {
      mediaQueryListeners.add(() => listener({ matches: matchesQuery(query) } as MediaQueryListEvent));
    },
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  });
}

async function resizeViewport(width: number): Promise<void> {
  window.innerWidth = width;
  mediaQueryListeners.forEach((notify) => notify());
  await flushPromises();
}

async function mountList(props: Record<string, unknown> = {}) {
  const i18n = createI18n("en", "USD");
  i18n.global.setLocaleMessage("en", enMessages);
  i18n.global.mergeLocaleMessage("en", uiKitMessages);
  setGlobals({ i18n });

  const wrapper = mount(OptionsList, {
    props: { section: createSection(), sectionName: SECTION_NAME, ...props },
    global: { plugins: [i18n, uiKit], stubs: { VcIcon: true } },
    attachTo: document.body,
  });

  // VcTable registers its columns when they mount
  await flushPromises();

  return wrapper;
}

function getRadio(wrapper: VueWrapper, productId: string) {
  return wrapper.get<HTMLInputElement>(`[data-test-id="options-list-${productId}-option"]`);
}

function getRadios(wrapper: VueWrapper) {
  return wrapper.findAll<HTMLInputElement>('input[type="radio"]');
}

function getRadioValues(wrapper: VueWrapper): string[] {
  return getRadios(wrapper).map((radio) => radio.element.value);
}

// The filters panel is teleported out of the list, so it is looked up on the whole page.
function getPage() {
  return new DOMWrapper(document.body);
}

function getFilterCheckbox(group: string, value: string) {
  return getPage().get<HTMLInputElement>(`[data-test-id="options-list-filter-${group}-${value}-option"]`);
}

function getSearchInput(wrapper: VueWrapper) {
  return wrapper.get<HTMLInputElement>('[data-test-id="options-list-search-input"]');
}

function getFiltersButton(wrapper: VueWrapper) {
  return wrapper.get<HTMLButtonElement>('[data-test-id="options-list-filters-button"]');
}

function getPriceSortButton(wrapper: VueWrapper) {
  return wrapper.findAll("th").at(-1)!.get("button");
}

async function openFilters(wrapper: VueWrapper): Promise<void> {
  await wrapper.get('[data-test-id="options-list-filters-button"]').trigger("click");
}

async function applyFilters(): Promise<void> {
  await getPage().get('[data-test-id="options-list-apply-button"]').trigger("click");
}

describe("OptionsList", () => {
  beforeEach(() => {
    setViewport(DESKTOP_WIDTH);
  });

  describe("desktop table", () => {
    it("renders a radio per option, all in the section's radio group", async () => {
      const wrapper = await mountList();

      expect(getRadioValues(wrapper)).toEqual(["p1", "p2", "p3", "p4"]);
      expect(getRadios(wrapper).every((radio) => radio.attributes("name") === SECTION_NAME)).toBe(true);
    });

    it("names the list after the section", async () => {
      const wrapper = await mountList();

      expect(wrapper.get("fieldset").attributes("aria-label")).toBe("Tyres");
    });

    it("checks the selected option's radio", async () => {
      const wrapper = await mountList({ modelValue: "p2" });

      expect(getRadio(wrapper, "p2").element.checked).toBe(true);
      expect(getRadio(wrapper, "p1").element.checked).toBe(false);
    });

    it("emits select with the product id when a radio is chosen", async () => {
      const wrapper = await mountList();

      await getRadio(wrapper, "p3").setValue(true);

      expect(wrapper.emitted("select")).toEqual([["p3"]]);
    });

    it("emits select when a row is clicked outside its radio", async () => {
      const wrapper = await mountList();

      await wrapper.get('[data-option-id="p4"] td:nth-child(3)').trigger("click");

      expect(wrapper.emitted("select")).toEqual([["p4"]]);
    });

    it("does not emit select for the option that is already chosen", async () => {
      const wrapper = await mountList({ modelValue: "p4" });

      await wrapper.get('[data-option-id="p4"] td:nth-child(3)').trigger("click");

      expect(wrapper.emitted("select")).toBeUndefined();
    });

    it("shows a column for each property that differs between options, and the price", async () => {
      const wrapper = await mountList();
      const headers = wrapper.findAll("th").map((header) => header.text());

      expect(headers).toEqual(expect.arrayContaining(["Brand", "Rim", "Price"]));
    });

    it("shows Included for a free option and a plus-prefixed price for an extra-cost one", async () => {
      const wrapper = await mountList();

      expect(wrapper.get('[data-option-id="p1"]').text()).toContain("Included");
      expect(wrapper.get('[data-option-id="p2"]').text()).toContain("+$30.00");
    });

    it("shows the list price next to a discounted option price only", async () => {
      const wrapper = await mountList();

      expect(wrapper.get('[data-option-id="p3"]').text()).toContain("+$10.00");
      expect(wrapper.get('[data-option-id="p3"]').text()).toContain("$15.00");
      expect(
        wrapper
          .get('[data-option-id="p2"]')
          .text()
          .match(/\$30\.00/g),
      ).toHaveLength(1);
    });

    it("sorts by a column and flips the direction on the second click", async () => {
      const wrapper = await mountList();

      await getPriceSortButton(wrapper).trigger("click");
      expect(getRadioValues(wrapper)).toEqual(["p1", "p3", "p4", "p2"]);

      await getPriceSortButton(wrapper).trigger("click");
      expect(getRadioValues(wrapper)).toEqual(["p2", "p4", "p3", "p1"]);
    });
  });

  describe("None option", () => {
    it("does not render None for a required section", async () => {
      const wrapper = await mountList();

      expect(getRadioValues(wrapper)).not.toContain(NONE_ID);
    });

    it("renders None as the last row of an optional section and selects it without a value", async () => {
      const wrapper = await mountList({ section: createSection(false) });

      expect(getRadioValues(wrapper).at(-1)).toBe(NONE_ID);
      expect(getRadio(wrapper, NONE_ID).element.checked).toBe(true);
    });

    it("emits select with undefined when None is chosen", async () => {
      const wrapper = await mountList({ section: createSection(false), modelValue: "p1" });

      await getRadio(wrapper, NONE_ID).setValue(true);

      expect(wrapper.emitted("select")).toEqual([[undefined]]);
    });

    it("keeps None out of the search and the sorting", async () => {
      const wrapper = await mountList({ section: createSection(false) });

      await wrapper.get('[data-test-id="options-list-search-input"]').setValue("alpha");
      expect(getRadioValues(wrapper)).toEqual(["p1", NONE_ID]);

      await getPriceSortButton(wrapper).trigger("click");
      expect(getRadioValues(wrapper).at(-1)).toBe(NONE_ID);
    });
  });

  describe("search", () => {
    it("filters options by name and property values, case-insensitively", async () => {
      const wrapper = await mountList();
      const input = wrapper.get('[data-test-id="options-list-search-input"]');

      await input.setValue("ZETA");
      expect(getRadioValues(wrapper)).toEqual(["p3", "p4"]);

      await input.setValue("zeta 18");
      expect(getRadioValues(wrapper)).toEqual(["p4"]);
    });

    it("keeps the selected option when the search would hide it", async () => {
      const wrapper = await mountList({ modelValue: "p1" });

      await wrapper.get('[data-test-id="options-list-search-input"]').setValue("zeta");

      expect(getRadioValues(wrapper)).toEqual(["p1", "p3", "p4"]);
    });

    it("animates the list height between the old and the new one when the search narrows it", async () => {
      const animate = vi.fn(() => ({ cancel: vi.fn() }));
      Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: animate });
      const heightSpy = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get");
      const wrapper = await mountList();

      heightSpy.mockReturnValueOnce(400).mockReturnValue(120);
      await wrapper.get('[data-test-id="options-list-search-input"]').setValue("zeta 18");
      await flushPromises();

      expect(animate).toHaveBeenCalledTimes(1);
      expect(animate).toHaveBeenCalledWith(
        expect.objectContaining({ height: ["400px", "120px"] }),
        expect.objectContaining({ easing: "ease-in-out" }),
      );

      heightSpy.mockRestore();
      Reflect.deleteProperty(HTMLElement.prototype, "animate");
    });

    it("shows an empty state with a reset that restores the list", async () => {
      const wrapper = await mountList();

      await wrapper.get('[data-test-id="options-list-search-input"]').setValue("nothing like this");
      expect(getRadios(wrapper)).toHaveLength(0);
      expect(wrapper.find('[data-test-id="options-list-empty"]').exists()).toBe(true);

      await wrapper.get('[data-test-id="options-list-reset-criteria-button"]').trigger("click");
      expect(getRadios(wrapper)).toHaveLength(4);
      expect(wrapper.find('[data-test-id="options-list-empty"]').exists()).toBe(false);
    });

    it("clears the search with its clear button while the filters leave nothing", async () => {
      const wrapper = await mountList();

      await openFilters(wrapper);
      await getFilterCheckbox("property:Brand", "Acme").setValue(true);
      await getFilterCheckbox("property:Rim", "18").setValue(true);
      await applyFilters();
      await getSearchInput(wrapper).setValue("a");

      await wrapper.getComponent(VcInput).getComponent(VcButton).trigger("click");

      expect(getSearchInput(wrapper).element.value).toBe("");
      expect(wrapper.find('[data-test-id="options-list-empty"]').exists()).toBe(true);
    });
  });

  describe("filters", () => {
    it("has no Filters button when nothing is worth filtering by", async () => {
      const options = [
        { id: "a", name: "A", properties: { Brand: "Acme" } },
        { id: "b", name: "B", properties: { Brand: "Acme" } },
      ];
      const wrapper = await mountList({ section: createSection(true, options) });

      expect(wrapper.find('[data-test-id="options-list-filters-button"]').exists()).toBe(false);
    });

    it("applies the checked values on Apply and shows them as chips", async () => {
      const wrapper = await mountList();

      await openFilters(wrapper);
      await getFilterCheckbox("property:Brand", "Zeta").setValue(true);
      expect(getRadios(wrapper)).toHaveLength(4);

      await applyFilters();

      expect(getRadioValues(wrapper)).toEqual(["p3", "p4"]);
      expect(wrapper.find('[data-test-id="options-list-property:Brand-Zeta-chip"]').exists()).toBe(true);
    });

    it("shows how many filters are applied on the Filters button, and nothing when there are none", async () => {
      const wrapper = await mountList();
      const countSelector = '[data-test-id="options-list-filters-count"]';

      expect(wrapper.find(countSelector).exists()).toBe(false);

      await openFilters(wrapper);
      await getFilterCheckbox("property:Brand", "Zeta").setValue(true);
      await getFilterCheckbox("property:Rim", "17").setValue(true);
      await applyFilters();

      expect(wrapper.get(countSelector).text()).toBe("2");
    });

    it("shows how many options each value would leave", async () => {
      const wrapper = await mountList();

      await openFilters(wrapper);

      expect(getFilterCheckbox("property:Rim", "17").element.closest("label")?.textContent).toContain("2");
    });

    it("filters by the price group", async () => {
      const wrapper = await mountList();

      await openFilters(wrapper);
      await getFilterCheckbox("price", "included").setValue(true);
      await applyFilters();

      expect(getRadioValues(wrapper)).toEqual(["p1"]);
    });

    it("keeps the selected option visible when the applied filters would hide it", async () => {
      const wrapper = await mountList({ modelValue: "p1" });

      await openFilters(wrapper);
      await getFilterCheckbox("property:Brand", "Zeta").setValue(true);
      await applyFilters();

      expect(getRadioValues(wrapper)).toEqual(["p1", "p3", "p4"]);
    });

    it("removes one value with its chip", async () => {
      const wrapper = await mountList();

      await openFilters(wrapper);
      await getFilterCheckbox("property:Brand", "Zeta").setValue(true);
      await getFilterCheckbox("property:Rim", "17").setValue(true);
      await applyFilters();
      expect(getRadioValues(wrapper)).toEqual(["p3"]);

      const chipButton = wrapper.get<HTMLButtonElement>('[data-test-id="options-list-property:Rim-17-chip"] button');
      chipButton.element.focus();
      await chipButton.trigger("click");

      expect(getRadioValues(wrapper)).toEqual(["p3", "p4"]);
      expect(document.activeElement).toBe(getFiltersButton(wrapper).element);
    });

    it("clears every applied filter with the reset chip", async () => {
      const wrapper = await mountList();

      await openFilters(wrapper);
      await getFilterCheckbox("property:Brand", "Zeta").setValue(true);
      await applyFilters();

      const resetChipButton = wrapper.get<HTMLButtonElement>('[data-test-id="options-list-reset-filters-chip"] button');
      resetChipButton.element.focus();
      expect(document.activeElement).toBe(resetChipButton.element);
      await resetChipButton.trigger("click");

      expect(getRadios(wrapper)).toHaveLength(4);
      expect(wrapper.find('[data-test-id="options-list-reset-filters-chip"]').exists()).toBe(false);
      expect(document.activeElement).toBe(getFiltersButton(wrapper).element);
    });

    it("says nothing else matches while the selected option stays in the list", async () => {
      const wrapper = await mountList({ modelValue: "p1" });

      await wrapper.get('[data-test-id="options-list-search-input"]').setValue("zzzz");

      expect(wrapper.find('[data-test-id="options-list-empty"]').exists()).toBe(true);
      expect(getRadioValues(wrapper)).toEqual(["p1"]);
    });

    it("moves focus to the mobile Filters button when the open popover goes away with the breakpoint", async () => {
      const wrapper = await mountList();

      await openFilters(wrapper);
      getFilterCheckbox("property:Brand", "Zeta").element.focus();
      await resizeViewport(MOBILE_WIDTH);

      expect(document.activeElement).toBe(getFiltersButton(wrapper).element);
    });

    it("leaves focus alone on a breakpoint change when it has left the open popover", async () => {
      const wrapper = await mountList();

      await openFilters(wrapper);
      getSearchInput(wrapper).element.focus();
      await resizeViewport(MOBILE_WIDTH);

      expect(document.activeElement).toBe(getSearchInput(wrapper).element);
    });

    it("discards unapplied choices when the popover is closed with Escape", async () => {
      const wrapper = await mountList();

      await openFilters(wrapper);
      await getFilterCheckbox("property:Brand", "Zeta").setValue(true);
      await getPage().get('[role="dialog"]').trigger("keydown", { key: "Escape" });
      await openFilters(wrapper);

      expect(getFilterCheckbox("property:Brand", "Zeta").element.checked).toBe(false);
      expect(getRadios(wrapper)).toHaveLength(4);
    });
  });

  describe("mobile", () => {
    beforeEach(() => {
      setViewport(MOBILE_WIDTH);
    });

    it("renders rows instead of a table, with the first two property values under the name", async () => {
      const wrapper = await mountList();
      const row = wrapper.get('[data-option-id="p2"]');

      expect(wrapper.find("table").exists()).toBe(false);
      expect(getRadioValues(wrapper)).toEqual(["p1", "p2", "p3", "p4"]);
      expect(row.text()).toContain("Bravo");
      expect(row.text()).toContain("Acme · 17");
      expect(row.text()).toContain("+$30.00");
    });

    it("shows the option image in its row, but not for None", async () => {
      const wrapper = await mountList({ section: createSection(false) });

      expect(wrapper.get('[data-option-id="p2"]').findComponent({ name: "VcImage" }).exists()).toBe(true);
      expect(wrapper.get(`[data-option-id="${NONE_ID}"]`).findComponent({ name: "VcImage" }).exists()).toBe(false);
    });

    it("emits select when a row's radio is chosen", async () => {
      const wrapper = await mountList();

      await getRadio(wrapper, "p2").setValue(true);

      expect(wrapper.emitted("select")).toEqual([["p2"]]);
    });

    it("renders None as the last row of an optional section", async () => {
      const wrapper = await mountList({ section: createSection(false) });

      expect(getRadioValues(wrapper).at(-1)).toBe(NONE_ID);
    });

    it("opens the filters in a side panel, applies them and closes it", async () => {
      const wrapper = await mountList();

      await openFilters(wrapper);
      const sidebar = wrapper.findComponent({ name: "VcPopupSidebar" });
      expect(sidebar.props("isVisible")).toBe(true);

      await getFilterCheckbox("property:Brand", "Zeta").setValue(true);
      await applyFilters();

      expect(sidebar.props("isVisible")).toBe(false);
      expect(getRadioValues(wrapper)).toEqual(["p3", "p4"]);
    });

    it("closes the side panel with Escape and drops the unapplied choices", async () => {
      const wrapper = await mountList();

      await openFilters(wrapper);
      await getFilterCheckbox("property:Brand", "Zeta").setValue(true);
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await nextTick();

      expect(wrapper.findComponent({ name: "VcPopupSidebar" }).props("isVisible")).toBe(false);
      expect(getRadios(wrapper)).toHaveLength(4);
    });

    it("moves focus to the desktop Filters button when the open side panel goes away with the breakpoint", async () => {
      const wrapper = await mountList();

      await openFilters(wrapper);
      await resizeViewport(DESKTOP_WIDTH);

      expect(wrapper.findComponent({ name: "VcPopupSidebar" }).exists()).toBe(false);
      expect(document.activeElement).toBe(getFiltersButton(wrapper).element);
    });

    it("leaves focus alone on a breakpoint change when it is not on the filters", async () => {
      const wrapper = await mountList();

      getSearchInput(wrapper).element.focus();
      await resizeViewport(DESKTOP_WIDTH);

      expect(document.activeElement).toBe(getSearchInput(wrapper).element);
    });
  });
});
