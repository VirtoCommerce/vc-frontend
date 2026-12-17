import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { defineComponent } from "vue";
import OrderStatusChips from "./order-status-chips.vue";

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

const TERMS = [
  { term: "New", label: "New", count: 5, isSelected: false },
  { term: "Completed", label: "Completed", count: 12, isSelected: false },
  { term: "Payment required", label: "Payment required", count: 1, isSelected: false },
];

function mountChips(selected: string[] = []) {
  return mount(OrderStatusChips, {
    props: { terms: TERMS, selected },
    global: {
      stubs: { VcChip: ChipStub },
      mocks: { $t: (key: string) => key, $n: (value: number) => String(value) },
    },
  });
}

describe("OrderStatusChips", () => {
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
});
