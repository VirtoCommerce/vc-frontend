import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { createI18n } from "@/i18n";
import { uiKit } from "@/ui-kit";
import { VcVariantPickerGroup } from "@/ui-kit/components/molecules";
import uiKitMessages from "@/ui-kit/locales/en.json";
import enMessages from "../../../../../../locales/en.json";
import OptionsTiles from "../options-tiles.vue";
import type { ConfigurationSectionType } from "@/core/api/graphql/types";

enableAutoUnmount(afterEach);

function money(amount: number) {
  const formatter = new Intl.NumberFormat("en", { style: "currency", currency: "USD" });

  return { amount, formattedAmount: formatter.format(amount) };
}

interface IOptionInit {
  id: string;
  name: string;
  imgSrc?: string;
  price?: number;
  listPrice?: number;
  quantity?: number;
}

function createOption({ id, name, imgSrc, price = 0, listPrice = price, quantity = 1 }: IOptionInit) {
  return {
    id: `option-${id}`,
    quantity,
    salePrice: money(price),
    listPrice: money(listPrice),
    extendedPrice: money(price * quantity),
    product: { id, name, imgSrc },
  };
}

function createSection(options: IOptionInit[], isRequired = false) {
  return {
    id: "section-1",
    name: "Icing",
    isRequired,
    type: "Product",
    options: options.map(createOption),
  } as unknown as ConfigurationSectionType;
}

function mountTiles(section: ConfigurationSectionType, props: Record<string, unknown> = {}) {
  const i18n = createI18n("en", "USD");
  i18n.global.setLocaleMessage("en", enMessages);
  i18n.global.mergeLocaleMessage("en", uiKitMessages);

  return mount(OptionsTiles, {
    props: { section, sectionName: "section-1", ...props },
    global: { plugins: [i18n, uiKit] },
  });
}

type WrapperType = ReturnType<typeof mountTiles>;

const PAID = [
  { id: "p1", name: "Vanilla", price: 5 },
  { id: "p2", name: "Chocolate", price: 8 },
];

function getTriggers(wrapper: WrapperType) {
  return wrapper.findAll('[data-test-id="product-option"], [data-test-id="none-option"]');
}

function getChecked(wrapper: WrapperType): string[] {
  return getTriggers(wrapper).map((trigger) => trigger.attributes("aria-checked") ?? "");
}

describe("OptionsTiles tiles", () => {
  it("renders a tile per product option and a trailing None for an optional section", () => {
    const wrapper = mountTiles(createSection(PAID));

    const triggers = getTriggers(wrapper);
    expect(triggers).toHaveLength(3);
    expect(triggers[0].text()).toContain("Vanilla");
    expect(triggers[1].text()).toContain("Chocolate");
    expect(triggers[2].attributes("data-test-id")).toBe("none-option");
    expect(triggers[2].text()).toBe("None");
  });

  it("adds no layout modifier for a single tile", () => {
    const wrapper = mountTiles(createSection([PAID[0]], true));

    expect(wrapper.getComponent(VcVariantPickerGroup).props("columns")).toBe(1);
    expect(wrapper.get('[data-test-id="options-grid"]').classes().join(" ")).not.toContain("options-tiles__group--");
  });

  it.each([
    { title: "two tiles", options: PAID, isRequired: true, modifier: "count-2", columns: 2 },
    { title: "three tiles", options: PAID, isRequired: false, modifier: "count-3", columns: 3 },
    {
      title: "more than three tiles",
      options: [...PAID, { id: "p3", name: "Lemon", price: 2 }, { id: "p4", name: "Mint", price: 3 }],
      isRequired: true,
      modifier: "many",
      columns: 3,
    },
  ])(
    "marks $title with the $modifier layout and asks the group for $columns columns",
    ({ options, isRequired, modifier, columns }) => {
      const wrapper = mountTiles(createSection(options, isRequired));

      expect(wrapper.get('[data-test-id="options-grid"]').classes()).toContain(`options-tiles__group--${modifier}`);
      expect(wrapper.getComponent(VcVariantPickerGroup).props("columns")).toBe(columns);
    },
  );

  it("renders no None tile for a required section", () => {
    const wrapper = mountTiles(createSection(PAID, true));

    expect(wrapper.find('[data-test-id="none-option"]').exists()).toBe(false);
    expect(wrapper.findAll('[data-test-id="product-option"]')).toHaveLength(2);
  });

  it("names the group after the section and keeps the radios apart by the given name", () => {
    const wrapper = mountTiles(createSection(PAID));

    expect(wrapper.get('[role="radiogroup"]').attributes("aria-label")).toBe("Icing");
    expect(wrapper.get('input[type="radio"]').attributes("name")).toBe("section-1");
  });

  it("checks the tile of the selected product", () => {
    const wrapper = mountTiles(createSection(PAID), { modelValue: "p2" });

    expect(getChecked(wrapper)).toEqual(["false", "true", "false"]);
  });

  it("checks None of an optional section while no product is selected", () => {
    const wrapper = mountTiles(createSection(PAID));

    expect(getChecked(wrapper)).toEqual(["false", "false", "true"]);
  });

  it("checks nothing in a required section while no product is selected", () => {
    const wrapper = mountTiles(createSection(PAID, true));

    expect(getChecked(wrapper)).toEqual(["false", "false"]);
  });

  it("follows the model value", async () => {
    const wrapper = mountTiles(createSection(PAID), { modelValue: "p1" });

    await wrapper.setProps({ modelValue: "p2" });

    expect(getChecked(wrapper)).toEqual(["false", "true", "false"]);
  });

  it("emits the product id of the clicked tile", async () => {
    const wrapper = mountTiles(createSection(PAID));

    await getTriggers(wrapper)[1].trigger("click");

    expect(wrapper.emitted("select")).toEqual([["p2"]]);
  });

  it("emits undefined when None is clicked", async () => {
    const wrapper = mountTiles(createSection(PAID), { modelValue: "p1" });

    await getTriggers(wrapper)[2].trigger("click");

    expect(wrapper.emitted("select")).toEqual([[undefined]]);
  });

  it("emits nothing when the selected tile is clicked again", async () => {
    const wrapper = mountTiles(createSection(PAID), { modelValue: "p1" });

    await getTriggers(wrapper)[0].trigger("click");

    expect(wrapper.emitted("select")).toBeUndefined();
  });

  it("selects with the keyboard", async () => {
    const wrapper = mountTiles(createSection(PAID));

    await getTriggers(wrapper)[0].trigger("keydown.space");

    expect(wrapper.emitted("select")).toEqual([["p1"]]);
  });

  it("shows the extra cost with a plus sign", () => {
    const wrapper = mountTiles(createSection(PAID));

    expect(getTriggers(wrapper)[0].text()).toContain("+$5.00");
  });

  it("shows Included for an option that costs nothing", () => {
    const wrapper = mountTiles(
      createSection([{ id: "p1", name: "Vanilla", price: 0, imgSrc: "/vanilla.png" }, ...PAID]),
    );

    const text = getTriggers(wrapper)[0].text();
    expect(text).toContain("Included");
    expect(text).not.toContain("$0.00");
  });

  it("shows the list price and a discount badge for a discounted option", () => {
    const wrapper = mountTiles(createSection([{ id: "p1", name: "Vanilla", price: 8, listPrice: 10 }, PAID[1]]));

    const text = getTriggers(wrapper)[0].text();
    expect(text).toContain("$8.00");
    expect(text).toContain("$10.00");
    expect(text).toContain("-20%");
  });

  it("shows no discount badge for a full-price option", () => {
    const wrapper = mountTiles(createSection(PAID));

    expect(wrapper.text()).not.toContain("%");
  });

  it("adds the fixed quantity after the name", () => {
    const wrapper = mountTiles(createSection([{ id: "p1", name: "Candle", price: 2, quantity: 12 }, PAID[0]]));

    const [candle, vanilla] = getTriggers(wrapper);
    expect(candle.text()).toContain("Candle");
    expect(candle.text()).toContain("· 12 pcs");
    expect(vanilla.text()).not.toContain("pcs");
  });

  it("shows the option images when some option has one", () => {
    const wrapper = mountTiles(createSection([{ ...PAID[0], imgSrc: "/vanilla.png" }, PAID[1]]));

    const images = wrapper.findAll("img");
    expect(images).toHaveLength(2);
    expect(images[0].attributes("src")).toBe("/vanilla.png");
  });

  it("shows no image frames when no option has an image", () => {
    const wrapper = mountTiles(createSection(PAID));

    expect(wrapper.find("img").exists()).toBe(false);
  });

  it("skips the options without a product", () => {
    const section = createSection(PAID);
    (section.options as unknown[]).push({ id: "text-option", quantity: 1, text: "Text" });

    const wrapper = mountTiles(section);

    expect(wrapper.findAll('[data-test-id="product-option"]')).toHaveLength(2);
  });
});

describe("OptionsTiles short options", () => {
  const COLORS = [
    { id: "c1", name: "Red" },
    { id: "c2", name: "Blue" },
  ];

  it("renders options without extra cost and image as a row of text pickers with None last", () => {
    const wrapper = mountTiles(createSection(COLORS));

    expect(wrapper.find('[data-test-id="options-row"]').exists()).toBe(true);
    expect(wrapper.find('[data-test-id="options-grid"]').exists()).toBe(false);
    expect(getTriggers(wrapper).map((trigger) => trigger.text())).toEqual(["Red", "Blue", "None"]);
  });

  it("renders no None picker for a required section", () => {
    const wrapper = mountTiles(createSection(COLORS, true));

    expect(getTriggers(wrapper).map((trigger) => trigger.text())).toEqual(["Red", "Blue"]);
  });

  it("checks the picker of the selected product", () => {
    const wrapper = mountTiles(createSection(COLORS), { modelValue: "c2" });

    expect(getChecked(wrapper)).toEqual(["false", "true", "false"]);
  });

  it("checks None while no product is selected", () => {
    const wrapper = mountTiles(createSection(COLORS));

    expect(getChecked(wrapper)).toEqual(["false", "false", "true"]);
  });

  it("emits the product id of the clicked picker and undefined for None", async () => {
    const wrapper = mountTiles(createSection(COLORS), { modelValue: "c1" });

    await getTriggers(wrapper)[1].trigger("click");
    await getTriggers(wrapper)[2].trigger("click");

    expect(wrapper.emitted("select")).toEqual([["c2"], [undefined]]);
  });

  it("adds the fixed quantity to the picker text", () => {
    const wrapper = mountTiles(createSection([{ id: "c1", name: "Red", quantity: 3 }, COLORS[1]]));

    expect(getTriggers(wrapper)[0].text()).toBe("Red · 3 pcs");
  });

  it("switches to tiles when an option costs extra", () => {
    const wrapper = mountTiles(createSection([COLORS[0], { id: "c2", name: "Blue", price: 3 }]));

    expect(wrapper.find('[data-test-id="options-grid"]').exists()).toBe(true);
  });

  it("switches to tiles when an option has an image", () => {
    const wrapper = mountTiles(createSection([{ ...COLORS[0], imgSrc: "/red.png" }, COLORS[1]]));

    expect(wrapper.find('[data-test-id="options-grid"]').exists()).toBe(true);
  });

  it("switches to tiles when two options share a name", () => {
    const wrapper = mountTiles(createSection([COLORS[0], { id: "c3", name: "Red" }]));

    expect(wrapper.find('[data-test-id="options-grid"]').exists()).toBe(true);
  });
});
