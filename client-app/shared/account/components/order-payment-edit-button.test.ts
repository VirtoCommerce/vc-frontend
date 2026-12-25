import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { defineComponent } from "vue";
import OrderPaymentEditButton from "./order-payment-edit-button.vue";

const VcButton = defineComponent({
  name: "VcButton",
  props: { ariaLabel: String, icon: String },
  template: "<button :data-icon='icon' :aria-label='ariaLabel'><slot /></button>",
});

describe("OrderPaymentEditButton", () => {
  it("names the icon-only button", () => {
    const wrapper = mount(OrderPaymentEditButton, {
      global: { stubs: { VcButton }, mocks: { $t: (key: string) => key } },
    });

    expect(wrapper.get("[data-icon='edit']").attributes("aria-label")).toBe("pages.account.order_payment.edit_button");
  });
});
