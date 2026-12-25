import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createWrapperFactory } from "@/core/utilities/tests";
import * as UIKitComponents from "@/ui-kit/components";
import LinkOrders from "./link-orders.vue";

const state = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return {
    route: { name: "Orders" },
    orderScope: ref("private"),
    canViewOrganizationOrders: ref(true),
    setOrderScope: vi.fn(),
  };
});

vi.mock("vue-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("vue-router")>()),
  useRoute: () => state.route,
}));

vi.mock("@/shared/account/composables/useOrderScope", () => ({ useOrderScope: () => state }));

enableAutoUnmount(afterEach);

const mountComponent = createWrapperFactory(mount, LinkOrders, {
  props: { item: { id: "orders", title: "Orders", route: { name: "Orders" } } },
  global: { components: UIKitComponents, stubs: { MobileMenuLink: true } },
});

const ALL_ORDERS = "[data-test-id='mobile-menu-organization-orders-radio']";
const MY_ORDERS = "[data-test-id='mobile-menu-private-orders-radio']";

describe("LinkOrders", () => {
  beforeEach(() => {
    state.route.name = "Orders";
    state.orderScope.value = "private";
    state.canViewOrganizationOrders.value = true;
    state.setOrderScope.mockClear();
  });

  it("marks the current scope", () => {
    const wrapper = mountComponent();

    expect((wrapper.get(MY_ORDERS).element as HTMLInputElement).checked).toBe(true);
    expect((wrapper.get(ALL_ORDERS).element as HTMLInputElement).checked).toBe(false);
  });

  it("switches the scope and closes the menu over the list", async () => {
    const wrapper = mountComponent();

    await wrapper.get(ALL_ORDERS).setValue(true);

    expect(state.setOrderScope).toHaveBeenCalledExactlyOnceWith("organization");
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("offers no scope without the organization orders permission", () => {
    state.canViewOrganizationOrders.value = false;

    expect(mountComponent().find("input").exists()).toBe(false);
  });

  it("offers no scope on other pages", () => {
    state.route.name = "Lists";

    expect(mountComponent().find("input").exists()).toBe(false);
  });
});
