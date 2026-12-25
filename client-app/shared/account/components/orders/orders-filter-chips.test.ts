import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { defineComponent } from "vue";
import OrdersFilterChips from "./orders-filter-chips.vue";

const ChipStub = defineComponent({
  name: "VcChip",

  props: {
    clickable: { type: Boolean, default: false },
    color: { type: String, default: undefined },
    variant: { type: String, default: undefined },
    disabled: { type: Boolean, default: false },
  },

  emits: ["click"],
  template: `<button type="button" @click="clickable && !disabled && $emit('click')"><slot /></button>`,
});

const BadgeStub = defineComponent({
  name: "VcBadge",

  props: {
    color: { type: String, default: undefined },
    variant: { type: String, default: undefined },
  },

  template: `<span><slot /></span>`,
});

const ScrollbarStub = defineComponent({
  name: "VcScrollbar",

  props: {
    tag: { type: String, default: "div" },
    horizontal: { type: Boolean, default: false },
    noBar: { type: Boolean, default: false },
  },

  template: `<component :is="tag"><slot /></component>`,
});

const ITEMS = [
  { value: "New", label: "New", count: 5 },
  { value: "Completed", label: "Completed", count: 12 },
  { value: "Payment required", label: "Payment required", count: 1 },
];

function mountChips(selected: string[] = [], slots: Record<string, string> = {}) {
  return mount(OrdersFilterChips, {
    props: { items: ITEMS, selected, legend: "Status", testIdPrefix: "order-status" },
    slots,
    global: {
      stubs: { VcChip: ChipStub, VcBadge: BadgeStub, VcScrollbar: ScrollbarStub },
      mocks: { $t: (key: string) => key, $n: (value: number) => String(value) },
    },
  });
}

describe("OrdersFilterChips", () => {
  it("is a named group that scrolls sideways without a bar", () => {
    const wrapper = mountChips();

    expect(wrapper.element.tagName).toBe("FIELDSET");
    expect(wrapper.get("legend").text()).toBe("Status");
    expect(wrapper.getComponent(ScrollbarStub).props()).toMatchObject({ horizontal: true, noBar: true });
  });

  it("renders a chip with its count for every status", () => {
    const wrapper = mountChips();

    expect(wrapper.find('[data-test-id="order-status-new-chip"]').text()).toContain("5");
    expect(wrapper.find('[data-test-id="order-status-completed-chip"]').text()).toContain("12");
    expect(wrapper.find('[data-test-id="order-status-payment-required-chip"]').exists()).toBe(true);
  });

  it("marks the selected statuses only", () => {
    const chips = mountChips(["Completed"]).findAllComponents(ChipStub);

    expect(chips.map((chip) => chip.props("variant"))).toEqual(["outline", "solid", "outline"]);
  });

  it("emits the status of a clicked chip", async () => {
    const wrapper = mountChips();

    await wrapper.find('[data-test-id="order-status-new-chip"]').trigger("click");

    expect(wrapper.emitted("toggle")).toEqual([["New"]]);
  });

  it("shows each count in a soft badge coloured like its chip", () => {
    const badges = mountChips(["Completed"]).findAllComponents(BadgeStub);

    expect(badges.map((badge) => badge.text())).toEqual(["5", "12", "1"]);
    expect(badges.map((badge) => badge.props("color"))).toEqual(["secondary", "primary", "secondary"]);
    expect(badges.every((badge) => badge.props("variant") === "soft")).toBe(true);
  });

  it("renders the append slot after the chips", () => {
    const wrapper = mountChips([], { append: '<button data-test-id="reset-filters-button">Reset</button>' });
    const children = wrapper.element.children;

    expect(children[children.length - 1].getAttribute("data-test-id")).toBe("reset-filters-button");
  });
});
