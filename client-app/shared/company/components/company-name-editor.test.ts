import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createI18n } from "vue-i18n";
import CompanyNameEditor from "./company-name-editor.vue";
import type { ComponentProps } from "vue-component-type-helpers";

const mocks = await vi.hoisted(async () => {
  const { defineComponent, h, ref } = await import("vue");

  return {
    saving: ref(false),
    updateOrganization: vi.fn(),
    Input: defineComponent({
      props: { modelValue: String, disabled: Boolean, error: Boolean },
      emits: { "update:modelValue": (value: string) => typeof value === "string" },

      setup:
        (_, { slots }) =>
        () =>
          h("div", slots.append?.()),
    }),
    Button: defineComponent({
      props: { disabled: Boolean, loading: Boolean },
      emits: { click: () => true },
      setup: () => () => h("div"),
    }),
  };
});

vi.mock("../composables/useOrganization", () => ({
  useOrganization: () => ({ loading: mocks.saving, updateOrganization: mocks.updateOrganization }),
}));

const i18n = createI18n({ legacy: false, locale: "en", messages: { en: {} }, missingWarn: false, fallbackWarn: false });

async function mountEditor(props: Partial<ComponentProps<typeof CompanyNameEditor>> = {}) {
  const wrapper = mount(CompanyNameEditor, {
    props: { organizationId: "org-1", name: "Acme", editable: true, ...props },
    global: {
      plugins: [i18n],
      stubs: { VcWidget: { template: "<div><slot /></div>" }, VcInput: mocks.Input, VcButton: mocks.Button },
    },
  });
  await flushPromises();

  return {
    wrapper,
    input: () => wrapper.findComponent(mocks.Input),
    save: () => wrapper.findComponent(mocks.Button),

    async type(value: string) {
      wrapper.findComponent(mocks.Input).vm.$emit("update:modelValue", value);
      await flushPromises();
    },
  };
}

enableAutoUnmount(afterEach);

beforeEach(() => {
  mocks.saving.value = false;
  mocks.updateOrganization.mockReset();
});

describe("CompanyNameEditor", () => {
  it("saves the trimmed name", async () => {
    const { input, save, type } = await mountEditor();
    expect(input().props("modelValue")).toBe("Acme");

    await type(" Acme Inc ");
    save().vm.$emit("click");

    expect(mocks.updateOrganization).toHaveBeenCalledExactlyOnceWith({ id: "org-1", name: "Acme Inc" });
  });

  it("names the icon-only save button", async () => {
    const { save } = await mountEditor();

    expect(save().attributes("aria-label")).toBe("common.buttons.save");
  });

  it("offers to save a changed and valid name only", async () => {
    const { input, save, type } = await mountEditor();
    expect(save().props("disabled")).toBe(true);

    await type("Acme Inc");
    expect(save().props("disabled")).toBe(false);

    await type("  ");
    expect(save().props("disabled")).toBe(true);
    expect(input().props("error")).toBe(true);

    await type("a".repeat(65));
    expect(save().props("disabled")).toBe(true);
  });

  it("is read-only without the edit permission", async () => {
    const { input, save } = await mountEditor({ editable: false });

    expect(input().props("disabled")).toBe(true);
    expect(save().exists()).toBe(false);
  });

  it("blocks the field while the name is being saved and while the organization is loading", async () => {
    const { wrapper, input, save } = await mountEditor();
    const state = () => [input().props("disabled"), save().props("loading")];
    expect(state()).toEqual([false, false]);

    mocks.saving.value = true;
    await flushPromises();
    expect(state()).toEqual([true, true]);

    mocks.saving.value = false;
    await wrapper.setProps({ loading: true });
    expect(state()).toEqual([true, true]);
  });

  it("takes the new name of the organization, and keeps the text when the organization is gone", async () => {
    const { wrapper, input, save, type } = await mountEditor();

    await type("Acme Inc");
    await wrapper.setProps({ name: "Acme Inc" });
    await flushPromises();
    expect(save().props("disabled")).toBe(true);

    await wrapper.setProps({ name: undefined });
    await flushPromises();
    expect(input().props("modelValue")).toBe("Acme Inc");
  });

  it("does not save the name after the session has lost the organization", async () => {
    const { wrapper, save, type } = await mountEditor();

    await type("Acme Inc");
    await wrapper.setProps({ organizationId: "" });
    save().vm.$emit("click");

    expect(mocks.updateOrganization).not.toHaveBeenCalled();
  });
});
