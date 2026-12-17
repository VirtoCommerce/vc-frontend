import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { defineComponent } from "vue";
import OrderStatusChips from "./order-status-chips.vue";

const ChipStub = defineComponent({
  name: "VcChip",

  props: {
    color: { type: String, default: undefined },
    variant: { type: String, default: undefined },
    disabled: { type: Boolean, default: false },
  },

  emits: ["click"],
  template: `<button type="button" @click="$emit('click')"><slot /></button>`,
});

const TERMS = [
  { term: "New", label: "New", count: 5, isSelected: false },
  { term: "Completed", label: "Completed", count: 12, isSelected: false },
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

    expect(wrapper.find('[data-test-id="order-status-New-chip"]').text()).toContain("5");
    expect(wrapper.find('[data-test-id="order-status-Completed-chip"]').text()).toContain("12");
  });

  it("marks the selected statuses only", () => {
    const chips = mountChips(["Completed"]).findAllComponents(ChipStub);

    expect(chips.map((chip) => chip.props("variant"))).toEqual(["outline", "solid"]);
  });

  it("emits the status of a clicked chip", async () => {
    const wrapper = mountChips();

    await wrapper.find('[data-test-id="order-status-New-chip"]').trigger("click");

    expect(wrapper.emitted("toggle")).toEqual([["New"]]);
  });
});
