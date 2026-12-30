import { enableAutoUnmount, shallowMount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent } from "vue";
import OrderData from "./order-data.vue";
import type { CustomerOrderType } from "@/core/api/graphql/types";

const VcAlert = defineComponent({
  name: "VcAlert",
  props: { color: { type: String, default: undefined } },
  template: "<div><slot /></div>",
});

enableAutoUnmount(afterEach);

describe("OrderData", () => {
  it.each([
    ["danger", "Cancelled"],
    ["warning", "Processing"],
  ])("shows the cancel reason as %s when the order is %s", (color, status) => {
    const wrapper = shallowMount(OrderData, {
      props: { order: { status, cancelReason: "Out of stock" } as CustomerOrderType },
      global: { stubs: { VcAlert }, mocks: { $t: (key: string) => key, $d: String } },
    });

    expect(wrapper.getComponent(VcAlert).props("color")).toBe(color);
  });
});
