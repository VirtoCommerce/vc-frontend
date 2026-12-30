import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent } from "vue";
import MembersFilterChips from "./members-filter-chips.vue";
import type { FacetItemType } from "@/core/types";

const ChipStub = defineComponent({
  props: { clickable: Boolean, closable: Boolean, closeButtonAriaLabel: String },
  emits: { close: () => true, click: () => true },
  template: "<div @click=\"clickable && $emit('click')\"><slot /></div>",
});

const facets: FacetItemType[] = [
  {
    label: "Role",
    paramName: "roleId",
    type: "terms",
    values: [
      { label: "Buyer", value: "buyer", selected: true },
      { label: "Admin", value: "admin", selected: false },
    ],
  },
  { label: "Status", paramName: "status", type: "terms", values: [{ label: "New", value: "new", selected: true }] },
];

function mountChips() {
  const wrapper = mount(MembersFilterChips, {
    props: { appliedFacets: facets },
    global: {
      mocks: { $t: (key: string, params?: { value: string }) => (params ? `${key} ${params.value}` : key) },
      stubs: { VcChip: ChipStub, VcIcon: true },
    },
  });

  return { wrapper, chips: () => wrapper.findAllComponents(ChipStub) };
}

enableAutoUnmount(afterEach);

describe("MembersFilterChips", () => {
  it("shows a closable chip per selected value, then the reset chip", () => {
    const { chips } = mountChips();

    expect(chips().map((chip) => chip.props("closable"))).toEqual([true, true, false]);
    expect(
      chips()
        .slice(0, 2)
        .map((chip) => chip.text()),
    ).toEqual(["Buyer", "New"]);
  });

  it("names the close button of a chip after its value", () => {
    const { chips } = mountChips();

    expect(
      chips()
        .slice(0, 2)
        .map((chip) => chip.props("closeButtonAriaLabel")),
    ).toEqual(["pages.company.members.buttons.remove_filter Buyer", "pages.company.members.buttons.remove_filter New"]);
  });

  it("asks to remove the closed value", () => {
    const { wrapper, chips } = mountChips();

    chips()[1].vm.$emit("close");

    expect(wrapper.emitted("remove")).toEqual([[facets[1], facets[1].values[0]]]);
    expect(wrapper.emitted("reset")).toBeUndefined();
  });

  it("asks to reset all with the last chip", async () => {
    const { wrapper, chips } = mountChips();

    await chips()[2].trigger("click");

    expect(wrapper.emitted("reset")).toHaveLength(1);
  });
});
