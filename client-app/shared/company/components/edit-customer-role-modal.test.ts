import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent } from "vue";
import EditCustomerRoleModal from "./edit-customer-role-modal.vue";
import type { ExtendedRoleType } from "@/core/types";
import VcRadioButton from "@/ui-kit/components/atoms/radio-button/vc-radio-button.vue";

const roles = [
  { id: "buyer", name: "Buyer" },
  { id: "manager", name: "Manager" },
] as ExtendedRoleType[];

const VcModal = defineComponent({
  name: "VcModal",
  template: "<div><slot /><slot name='actions' :close='() => {}' /></div>",
});

const VcButton = defineComponent({
  name: "VcButton",
  props: { disabled: Boolean },
  template: "<button type='button' :disabled='disabled'><slot /></button>",
});

const Host = defineComponent({
  components: { EditCustomerRoleModal },
  setup: () => ({ roles }),

  template: `
    <EditCustomerRoleModal v-for="n in 2" :key="n" :roles="roles" current-role-id="buyer" :loading="false" />
  `,
});

enableAutoUnmount(afterEach);

function mountModals() {
  return mount(Host, {
    attachTo: document.body,
    global: {
      components: { VcRadioButton },
      stubs: { VcModal, VcButton, VcAlert: true, VcInputDetails: true },
      mocks: { $t: (key: string) => key },
    },
  }).findAllComponents(EditCustomerRoleModal);
}

describe("EditCustomerRoleModal", () => {
  it("puts the roles of one dialog in one radio group, separate from another dialog's", () => {
    const [first, second] = mountModals().map((modal) =>
      modal.findAll("input[type='radio']").map((radio) => radio.attributes("name")),
    );

    expect(first).toHaveLength(2);
    expect(first[0]).toBeTruthy();
    expect(first[1]).toBe(first[0]);
    expect(second[0]).not.toBe(first[0]);
  });

  it("moves the selection to the picked role and confirms it", async () => {
    const [modal, other] = mountModals();
    const isChecked = (radio: { element: Element }) => (radio.element as HTMLInputElement).checked;

    expect(modal.findAll("input[type='radio']").map(isChecked)).toEqual([true, false]);

    await modal.findAll("input[type='radio']")[1].setValue();

    expect(modal.findAll("input[type='radio']").map(isChecked)).toEqual([false, true]);
    expect(other.findAll("input[type='radio']").map(isChecked)).toEqual([true, false]);

    await modal
      .findAllComponents(VcButton)
      .find((button) => button.text() === "common.buttons.save")
      ?.trigger("click");

    expect(modal.emitted("confirm")).toEqual([["manager"]]);
  });
});
