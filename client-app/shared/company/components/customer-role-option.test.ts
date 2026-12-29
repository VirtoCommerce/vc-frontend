import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import CustomerRoleOption from "./customer-role-option.vue";
import type { ExtendedRoleType } from "@/core/types";
import VcRadioButton from "@/ui-kit/components/atoms/radio-button/vc-radio-button.vue";

const role = { id: "role-buyer", name: "Buyer", description: "Places orders" } as ExtendedRoleType;

enableAutoUnmount(afterEach);

afterEach(() => {
  vi.restoreAllMocks();
});

describe("CustomerRoleOption", () => {
  it("names the radio button after the role it picks", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const wrapper = mount(CustomerRoleOption, {
      props: { role, name: "roles" },
      global: { components: { VcRadioButton }, stubs: { VcInputDetails: true } },
    });

    expect(wrapper.get("input[type='radio']").attributes("aria-label")).toBe("Buyer");
    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining("VcRadioButton"));
  });

  it("picks its role when the radio button is chosen", async () => {
    const wrapper = mount(CustomerRoleOption, {
      props: { role, name: "roles" },
      global: { components: { VcRadioButton }, stubs: { VcInputDetails: true } },
    });

    await wrapper.get("input[type='radio']").setValue();

    expect(wrapper.emitted("update:modelValue")).toEqual([["role-buyer"]]);
  });
});
