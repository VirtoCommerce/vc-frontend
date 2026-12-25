import { enableAutoUnmount, shallowMount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, ref } from "vue";
import OrdersMobileFilters from "./orders-mobile-filters.vue";

vi.mock("../../composables/useUserOrdersFilter", () => ({
  useUserOrdersFilter: () => ({
    filterData: ref({ statuses: [], customerNames: [] }),
    isFilterEmpty: ref(true),
    isFilterDirty: ref(false),
    selectedDateFilterType: ref(undefined),
    handleOrdersDateFilterChange: () => {},
    applyFilters: () => {},
    resetFilters: () => {},
    showCustomerNameFilter: ref(false),
    organizationCustomerNames: ref([]),
  }),
}));

const ButtonStub = defineComponent({
  name: "VcButton",
  props: { ariaLabel: { type: String, default: undefined } },
  template: "<button><slot /></button>",
});

const SidebarStub = defineComponent({
  name: "VcPopupSidebar",
  template: "<div />",
});

enableAutoUnmount(afterEach);

function mountFilters(attrs: Record<string, string> = {}) {
  return shallowMount(OrdersMobileFilters, {
    props: { orderScope: "private" as const, loading: false },
    attrs,
    global: {
      stubs: { VcButton: ButtonStub, VcIcon: true, VcPopupSidebar: SidebarStub },
      mocks: { $t: (key: string) => key },
    },
  });
}

describe("OrdersMobileFilters", () => {
  // On phones the trigger shows only the icon, so the name has to come from aria-label.
  it("names the filters trigger", () => {
    expect(mountFilters().findComponent(ButtonStub).props("ariaLabel")).toBe("common.buttons.filters");
  });

  it("lets the parent rename the trigger", () => {
    expect(mountFilters({ "aria-label": "Order filters" }).findComponent(ButtonStub).props("ariaLabel")).toBe(
      "Order filters",
    );
  });

  it("passes the block class to the sidebar dialog", () => {
    expect(mountFilters().findComponent(SidebarStub).classes()).toContain("orders-mobile-filters");
  });
});
