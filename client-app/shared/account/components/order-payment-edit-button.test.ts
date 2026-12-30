import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent } from "vue";
import OrderPaymentBillingAddress from "./order-payment-billing-address.vue";
import OrderPaymentEditButton from "./order-payment-edit-button.vue";
import OrderPaymentMethod from "./order-payment-method.vue";
import type { VueWrapper } from "@vue/test-utils";
import VcLabel from "@/ui-kit/components/atoms/label/vc-label.vue";

const EDIT_KEY = "pages.account.order_payment.edit_button";

const VcButton = defineComponent({
  name: "VcButton",
  props: { ariaLabel: String, icon: String },
  template: "<button :data-icon='icon' :aria-label='ariaLabel'><slot /></button>",
});

const VcWidget = defineComponent({
  name: "VcWidget",
  template: "<div><slot /><slot name='default-container' /></div>",
});

const global = {
  components: { VcLabel },
  stubs: { VcButton, VcWidget, VcImage: true },
  mocks: { $t: (key: string) => key },
};

let wrapper: VueWrapper | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

function labelledBy(button: Element): string[] {
  return button.getAttribute("aria-labelledby")?.split(" ") ?? [];
}

function textButton(root: VueWrapper) {
  return root.get("button:not([data-icon])");
}

describe("OrderPaymentEditButton", () => {
  it("names the icon-only button", () => {
    wrapper = mount(OrderPaymentEditButton, { global });

    const icon = wrapper.get("[data-icon='edit']");

    expect(icon.attributes("aria-label")).toBe(EDIT_KEY);
    expect(icon.attributes("aria-labelledby")).toBeUndefined();
  });

  it("emits click from the icon-only button", async () => {
    wrapper = mount(OrderPaymentEditButton, { global });

    await wrapper
      .findAllComponents(VcButton)
      .find((button) => button.props("icon") === "edit")
      ?.trigger("click");

    expect(wrapper.emitted("click")).toHaveLength(1);
  });

  it("adds the section label to both buttons' names, after their own text", () => {
    wrapper = mount(OrderPaymentEditButton, { props: { labelId: "section-label" }, global });

    expect(textButton(wrapper).text()).toBe(EDIT_KEY);

    for (const button of wrapper.findAll("button")) {
      expect(labelledBy(button.element)).toEqual([button.attributes("id"), "section-label"]);
    }
  });

  it.each([
    ["billing address", OrderPaymentBillingAddress, "pages.account.order_payment.billing_address_label"],
    ["payment method", OrderPaymentMethod, "pages.account.order_payment.payment_method_label"],
  ])("reads Edit plus the %s label", (_, section, labelKey) => {
    wrapper = mount(section, { attachTo: document.body, global });

    const buttons = wrapper.findAll("button");

    expect(buttons).toHaveLength(2);
    expect(textButton(wrapper).text()).toBe(EDIT_KEY);

    for (const button of buttons) {
      const [ownId, labelId] = labelledBy(button.element);

      expect(ownId).toBe(button.attributes("id"));
      expect(document.getElementById(labelId)?.textContent?.trim()).toBe(labelKey);
    }
  });
});
