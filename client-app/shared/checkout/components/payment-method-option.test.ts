import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, ref } from "vue";
import PaymentMethodOption from "./payment-method-option.vue";
import type { PaymentMethodType } from "@/core/api/graphql/types";
import type { VueWrapper } from "@vue/test-utils";

const method = { code: "card", name: "Bank card", logoUrl: "" } as PaymentMethodType;

const VcButton = defineComponent({
  name: "VcButton",
  template: "<button type='button'><slot /></button>",
});

const VcIcon = defineComponent({
  name: "VcIcon",
  props: { label: { type: String, default: undefined } },
  template: "<span />",
});

function makeHost(initiallySelected: boolean, selectsOnClick: boolean) {
  return defineComponent({
    components: { PaymentMethodOption },

    setup() {
      const selected = ref(initiallySelected);

      function onSelect(): void {
        if (selectsOnClick) {
          selected.value = true;
        }
      }

      return { method, selected, onSelect };
    },

    template: `<PaymentMethodOption :method="method" :selected="selected" @select="onSelect" />`,
  });
}

let wrapper: VueWrapper | undefined;

function mountOption(initiallySelected = false, selectsOnClick = true) {
  wrapper = mount(makeHost(initiallySelected, selectsOnClick), {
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
    expect(button.text()).toBe("shared.checkout.payment_method_modal.select_button");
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
    expect(document.activeElement).toBe(option.getComponent(PaymentMethodOption).element);
  });

  it("leaves focus on the Select button when the parent keeps the option unselected", async () => {
    const option = mountOption(false, false);
    const button = option.get("button");

    (button.element as HTMLButtonElement).focus();
    await button.trigger("click");
    await flushPromises();

    expect(document.activeElement).toBe(button.element);
  });
});
