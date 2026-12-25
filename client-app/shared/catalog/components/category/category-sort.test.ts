import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VcTabSwitch, VcTabSwitchGroup } from "@/ui-kit/components/molecules";
import CategorySort from "./category-sort.vue";
import type { IProductSortingOption } from "@/shared/catalog/composables/useProductSortings";

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));

const OPTIONS: IProductSortingOption[] = [
  { id: "", name: "Featured" },
  { id: "name-ascending", name: "Alphabetically, A-Z" },
  { id: "name-descending", name: "Alphabetically, Z-A" },
  { id: "price-ascending", name: "Price, low to high" },
  { id: "price-descending", name: "Price, high to low" },
  { id: "createddate-descending", name: "Date, new to old" },
  { id: "createddate-ascending", name: "Date, old to new" },
];

const TAB = '[data-test-id^="sort-tab-"]';

function mountSort(props: { modelValue?: string; loading?: boolean } = {}) {
  return mount(CategorySort, {
    // A bound v-model, as in category.vue: the parent, not the tabs, decides the applied sort.
    props: { options: OPTIONS, "onUpdate:modelValue": vi.fn(), ...props },
    global: {
      components: { VcTabSwitch, VcTabSwitchGroup },
      stubs: { VcIcon: true },
      mocks: { $t: (key: string) => key },
    },
  });
}

type WrapperType = ReturnType<typeof mountSort>;

function tabIds(wrapper: WrapperType) {
  return wrapper.findAll(TAB).map((tab) => tab.attributes("data-test-id"));
}

function checkedTab(wrapper: WrapperType) {
  return wrapper
    .findAll(TAB)
    .find((tab) => tab.find('[role="radio"]').attributes("aria-checked") === "true")
    ?.attributes("data-test-id");
}

async function clickTab(wrapper: WrapperType, id: string) {
  await wrapper.find(`[data-test-id="sort-tab-${id || "default"}"] [role="radio"]`).trigger("click");
}

enableAutoUnmount(afterEach);

describe("CategorySort", () => {
  it("leaves A-Z, Z-A and Oldest out while none of them is applied", () => {
    const wrapper = mountSort({ modelValue: "" });

    expect(tabIds(wrapper)).toEqual([
      "sort-tab-default",
      "sort-tab-price-ascending",
      "sort-tab-price-descending",
      "sort-tab-createddate-descending",
    ]);
  });

  it("shows a hidden sorting while it is the applied one", () => {
    const wrapper = mountSort({ modelValue: "name-descending" });

    expect(tabIds(wrapper)).toEqual([
      "sort-tab-default",
      "sort-tab-name-descending",
      "sort-tab-price-ascending",
      "sort-tab-price-descending",
      "sort-tab-createddate-descending",
    ]);
    expect(checkedTab(wrapper)).toBe("sort-tab-name-descending");
  });

  it("captions a tab with its short name, or with the sorting's name when it has none", () => {
    const wrapper = mountSort({ modelValue: "" });

    const captions = Object.fromEntries(
      wrapper.findAll(TAB).map((tab) => [tab.attributes("data-test-id"), tab.text()]),
    );

    expect(captions).toEqual({
      "sort-tab-default": "Featured",
      "sort-tab-price-ascending": "shared.sorting.short.price_low_to_high",
      "sort-tab-price-descending": "shared.sorting.short.price_high_to_low",
      "sort-tab-createddate-descending": "shared.sorting.short.date_new_to_old",
    });
  });

  it("names each tab by its visible caption", () => {
    const wrapper = mountSort({ modelValue: "" });

    for (const radio of wrapper.findAll('[role="radio"]')) {
      expect(radio.attributes("aria-label")).toBe(radio.text());
    }
  });

  it("emits nothing when the selected tab is clicked", async () => {
    const wrapper = mountSort({ modelValue: "price-ascending" });

    await clickTab(wrapper, "price-ascending");

    expect(wrapper.emitted("change")).toBeUndefined();
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
  });

  it("disables the tabs while loading, so a click changes nothing", async () => {
    const wrapper = mountSort({ modelValue: "", loading: true });

    const radios = wrapper.findAll('[role="radio"]');

    expect(radios).toHaveLength(4);

    for (const radio of radios) {
      expect(radio.attributes("aria-disabled")).toBe("true");
    }

    await clickTab(wrapper, "price-descending");

    expect(wrapper.emitted("change")).toBeUndefined();
    expect(checkedTab(wrapper)).toBe("sort-tab-default");

    await wrapper.setProps({ loading: false });

    for (const radio of wrapper.findAll('[role="radio"]')) {
      expect(radio.attributes("aria-disabled")).toBeUndefined();
    }
  });

  it("keeps the clicked tab checked until loading ends", async () => {
    const wrapper = mountSort({ modelValue: "" });

    await clickTab(wrapper, "price-descending");

    expect(wrapper.emitted("change")).toEqual([["price-descending"]]);
    expect(wrapper.emitted("update:modelValue")).toEqual([["price-descending"]]);
    expect(checkedTab(wrapper)).toBe("sort-tab-price-descending");

    await wrapper.setProps({ loading: true });

    expect(checkedTab(wrapper)).toBe("sort-tab-price-descending");

    await wrapper.setProps({ loading: false });

    expect(checkedTab(wrapper)).toBe("sort-tab-default");
  });

  it("drops the clicked tab when the applied sort changes from outside", async () => {
    const wrapper = mountSort({ modelValue: "" });

    await clickTab(wrapper, "price-descending");
    await wrapper.setProps({ loading: true });
    await wrapper.setProps({ modelValue: "price-ascending" });

    expect(checkedTab(wrapper)).toBe("sort-tab-price-ascending");
  });
});
