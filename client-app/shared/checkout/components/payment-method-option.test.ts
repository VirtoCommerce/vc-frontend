import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, ref } from "vue";
import PaymentMethodOption from "./payment-method-option.vue";
import type { PaymentMethodType } from "@/core/api/graphql/types";
import type { VueWrapper } from "@vue/test-utils";

const method = { code: "card", name: "Bank card", logoUrl: "" } as PaymentMethodType;

// The click listener falls through to the native button.
const VcButton = defineComponent({
  name: "VcButton",
  template: "<button type='button'><slot /></button>",
});

const VcIcon = defineComponent({
  name: "VcIcon",
  props: { label: { type: String, default: undefined } },
  template: "<span />",
});

// Holds the selection the way the payment method dialog does.
function makeHost(initiallySelected: boolean) {
  return defineComponent({
    components: { PaymentMethodOption },

    setup() {
      return { method, selected: ref(initiallySelected) };
    },

    template: `<PaymentMethodOption :method="method" :selected="selected" @select="selected = true" />`,
  });
}

let wrapper: VueWrapper | undefined;

function mountOption(initiallySelected = false) {
  wrapper = mount(makeHost(initiallySelected), {
    attachTo: document.body,
    global: {
      stubs: { VcButton, VcIcon, VcImage: true },
      mocks: { $t: (key: string) => key },
    },
  });

  return wrapper;
}

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

describe("PaymentMethodOption", () => {
  it("names the Select button after its method, starting with the visible text", () => {
    const button = mountOption().get("button");
    const [ownId, nameId] = button.attributes("aria-labelledby")!.split(" ");

    expect(ownId).toBe(button.attributes("id"));
    expect(document.getElementById(nameId)?.textContent?.trim()).toBe("Bank card");
  });

  it("labels the selected-state tick", () => {
    expect(mountOption(true).findComponent(VcIcon).props("label")).toBe(
      "shared.checkout.payment_method_modal.selected_label",
    );
  });

  it("keeps focus in the option when the Select button gives way to the tick", async () => {
    const option = mountOption();
    const button = option.get("button");

    (button.element as HTMLButtonElement).focus();
    await button.trigger("click");
    await flushPromises();

    expect(option.find("button").exists()).toBe(false);
    expect(document.activeElement).toBe(option.get(".payment-method-option").element);
  });
});
