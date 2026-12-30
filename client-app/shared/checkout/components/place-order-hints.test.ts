import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { ref } from "vue";
import { useCheckoutGuards } from "@/shared/checkout/composables/useCheckoutGuards";
import PlaceOrderHints from "./place-order-hints.vue";

enableAutoUnmount(afterEach);

// VCST-6863: a module's guard says why Place order is closed, next to the button.
describe("PlaceOrderHints", () => {
  const { registerGuard, unregisterGuard } = useCheckoutGuards();

  afterEach(() => unregisterGuard("terms"));

  function mountHints() {
    return mount(PlaceOrderHints, {
      global: { stubs: { VcAlert: { template: "<div data-test-id='place-order-hint'><slot /></div>" } } },
    });
  }

  it("shows the reason of a guard holding the order, and hides it once the guard lets the order through", async () => {
    const accepted = ref(false);
    registerGuard("terms", { canPlaceOrder: accepted, reason: "Accept the subscription terms." });
    const wrapper = mountHints();

    expect(wrapper.findAll("[data-test-id='place-order-hint']").map((x) => x.text())).toEqual([
      "Accept the subscription terms.",
    ]);

    accepted.value = true;
    await wrapper.vm.$nextTick();

    expect(wrapper.find("[data-test-id='place-order-hint']").exists()).toBe(false);
  });

  it("shows nothing when no guard holds the order", () => {
    expect(mountHints().find("[data-test-id='place-order-hint']").exists()).toBe(false);
  });
});
