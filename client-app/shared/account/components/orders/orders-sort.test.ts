import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { defineComponent } from "vue";
import OrdersSort from "./orders-sort.vue";
import type { SortDirectionType } from "@/core/types";

const SelectStub = defineComponent({
  name: "VcSelect",
  props: { modelValue: { type: String, default: undefined }, items: { type: Array, default: () => [] } },
  emits: ["change"],
  template: "<div />",
});

const ButtonStub = defineComponent({
  name: "VcButton",
  props: { icon: { type: String, default: undefined } },
  emits: ["click"],
  template: `<button type="button" @click="$emit('click')" />`,
});

const COLUMNS = [
  { id: "name", title: "Item", sortable: true },
  { id: "price", title: "Price", sortable: true },
  { id: "actions" },
];

function mountSort(direction: SortDirectionType = "desc") {
  return mount(OrdersSort, {
    props: { columns: COLUMNS, sort: { column: "price", direction } },
    global: {
      stubs: { VcSelect: SelectStub, VcButton: ButtonStub },
      mocks: { $t: (key: string) => key },
    },
  });
}

describe("OrdersSort", () => {
  it("offers the sortable columns with the current one selected", () => {
    const select = mountSort().findComponent(SelectStub);

    expect(select.props("items")).toEqual([COLUMNS[0], COLUMNS[1]]);
    expect(select.props("modelValue")).toBe("price");
  });

  it("sorts by the chosen column", async () => {
    const wrapper = mountSort();

    wrapper.findComponent(SelectStub).vm.$emit("change", "name");
    await wrapper.vm.$nextTick();

    expect(wrapper.emitted("sort")).toEqual([[{ column: "name", direction: "desc" }]]);
  });

  it.each([
    ["desc", "asc"],
    ["asc", "desc"],
  ] as const)("turns %s into %s for the same column", async (direction, expected) => {
    const wrapper = mountSort(direction);

    await wrapper.findComponent(ButtonStub).trigger("click");

    expect(wrapper.emitted("sort")).toEqual([[{ column: "price", direction: expected }]]);
  });
});
