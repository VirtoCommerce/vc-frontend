import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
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

describe("VcLineItems eyebrow", () => {
  it("renders the eyebrow slot in each row with that row's item", () => {
    const wrapper = mount(VcLineItems, {
      props: { items },
      slots: { eyebrow: '<template #eyebrow="{ item }">{{ item.id }}</template>' },
      global,
    });

    expect(wrapper.findAll("[data-test-id='line-item-eyebrow']").map((eyebrow) => eyebrow.text())).toEqual([
      "line-1",
      "line-2",
    ]);
  });

  it("renders no eyebrow without the slot", () => {
    const wrapper = mount(VcLineItems, { props: { items }, global });

    expect(wrapper.find("[data-test-id='line-item-eyebrow']").exists()).toBe(false);
  });
});
