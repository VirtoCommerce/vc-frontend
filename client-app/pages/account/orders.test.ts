import { enableAutoUnmount, shallowMount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, reactive } from "vue";
import OrdersPage from "./orders.vue";
import type { LocationQueryRaw } from "vue-router";

const route = reactive<{ name: string; query: LocationQueryRaw }>({ name: "Orders", query: {} });

vi.mock("vue-router", () => ({ useRoute: () => route, useRouter: vi.fn() }));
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
  route.query = query;
  return shallowMount(OrdersPage, { global: { mocks: { $t: (key: string) => key }, stubs: { VcTypography: true } } });
}

describe("orders page view", () => {
  beforeEach(() => {
    localStorage.setItem("orders-view-user-1", "items");
    route.name = "Orders";
  });

  it("opens the orders for a link that holds their list, also when the items view was the last one", () => {
    const wrapper = openPage({ status: "Completed" });

    expect(wrapper.findComponent({ name: "PurchasedProducts" }).exists()).toBe(false);
  });

  it("opens the orders when Back brings such a link to the open items view", async () => {
    const wrapper = openPage({});
    expect(wrapper.findComponent({ name: "PurchasedProducts" }).exists()).toBe(true);

    route.query = { status: "Completed" };
    await nextTick();

    expect(wrapper.findComponent({ name: "PurchasedProducts" }).exists()).toBe(false);
  });

  it("keeps the items view when a link of the next page has a param of the same name", async () => {
    const wrapper = openPage({});

    Object.assign(route, { name: "Returns", query: { page: "2" } });
    await nextTick();

    expect(wrapper.findComponent({ name: "PurchasedProducts" }).exists()).toBe(true);
  });

  it("keeps the items view for a link without the orders list", () => {
    const wrapper = openPage({ utm_source: "mail" });

    expect(wrapper.findComponent({ name: "PurchasedProducts" }).exists()).toBe(true);
  });

  it("keeps the items view when another tab opens the orders", async () => {
    const wrapper = openPage({});
    const key = "orders-view-user-1";

    localStorage.setItem(key, "orders");
    window.dispatchEvent(
      new StorageEvent("storage", { key, oldValue: "items", newValue: "orders", storageArea: localStorage }),
    );
    await nextTick();

    expect(wrapper.findComponent({ name: "PurchasedProducts" }).exists()).toBe(true);
  });

  it("remembers the view for the next visit", async () => {
    const wrapper = openPage({ status: "Completed" });
    await nextTick();
    wrapper.unmount();

    expect(localStorage.getItem("orders-view-user-1")).toBe("orders");
  });
});
