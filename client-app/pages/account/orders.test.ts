import { enableAutoUnmount, shallowMount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OrdersPage from "./orders.vue";
import type { LocationQueryRaw } from "vue-router";

const mocks = vi.hoisted<{ query: LocationQueryRaw }>(() => ({ query: {} }));

vi.mock("vue-router", () => ({ useRoute: () => ({ name: "Orders", query: mocks.query }), useRouter: vi.fn() }));
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));
vi.mock("@/core/composables", () => ({ usePageHead: vi.fn() }));
vi.mock("@/shared/account", () => ({
  Orders: { name: "Orders", template: "<div />" },
  OrdersViewSwitch: { name: "OrdersViewSwitch", template: "<div />" },
  PurchasedProducts: { name: "PurchasedProducts", template: "<div />" },
  useUser: () => ({ user: { value: { id: "user-1" } } }),
}));

enableAutoUnmount(afterEach);

function openPage(query: LocationQueryRaw) {
  mocks.query = query;
  return shallowMount(OrdersPage, { global: { mocks: { $t: (key: string) => key }, stubs: { VcTypography: true } } });
}

describe("orders page view", () => {
  beforeEach(() => {
    localStorage.setItem("orders-view-user-1", "items");
  });

  it("opens the orders for a link that holds their list, also when the items view was the last one", () => {
    const wrapper = openPage({ status: "Completed" });

    expect(wrapper.findComponent({ name: "Orders" }).exists()).toBe(true);
    expect(wrapper.findComponent({ name: "PurchasedProducts" }).exists()).toBe(false);
  });

  it("keeps the items view for a link without the orders list", () => {
    const wrapper = openPage({ utm_source: "mail" });

    expect(wrapper.findComponent({ name: "PurchasedProducts" }).exists()).toBe(true);
  });
});
