import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { createI18n } from "@/i18n";
import { uiKit } from "@/ui-kit";
import uiKitMessages from "@/ui-kit/locales/en.json";
import enMessages from "../../../../../../locales/en.json";
import ConfigurationSection from "../configuration-section.vue";
import type { ConfigurationSectionType } from "@/core/api/graphql/types";

enableAutoUnmount(afterEach);

const SECTION = {
  id: "icing",
  name: "Icing",
  description: "Pick the icing",
  isRequired: false,
  type: "Product",
} as ConfigurationSectionType;

function mountSection(props: Record<string, unknown> = {}, slotContent = "<p data-test-id='body'>Body</p>") {
  const i18n = createI18n("en", "USD");
  i18n.global.setLocaleMessage("en", enMessages);
  i18n.global.mergeLocaleMessage("en", uiKitMessages);

  return mount(ConfigurationSection, {
    props: { section: SECTION, number: 2, ...props },
    slots: { default: slotContent },
    global: { plugins: [i18n, uiKit] },
  });
}

describe("ConfigurationSection", () => {
  it("is addressable for the checklist navigation", () => {
    const wrapper = mountSection();

    expect(wrapper.attributes("id")).toBe("product-configuration-section-icing");
    expect(wrapper.attributes("tabindex")).toBe("-1");
    expect(wrapper.attributes("data-test-id")).toBe("section");
  });

  it("shows the number, the title and the description, and renders the body", () => {
    const wrapper = mountSection();

    expect(wrapper.get('[data-test-id="section-number"]').text()).toBe("2");
    expect(wrapper.get('[data-test-id="section-title"]').text()).toBe("Icing");
    expect(wrapper.get('[data-test-id="section-description"]').text()).toBe("Pick the icing");
    expect(wrapper.find('[data-test-id="body"]').exists()).toBe(true);
  });

  it("names the group after its title", () => {
    const wrapper = mountSection();
    const titleId = wrapper.get('[data-test-id="section-title"]').attributes("id");

    expect(titleId).toBeTruthy();
    expect(wrapper.attributes("aria-labelledby")).toBe(titleId);
  });

  it("fills the number circle only when a choice exists", async () => {
    const wrapper = mountSection();
    expect(wrapper.classes()).not.toContain("configuration-section--selected");

    await wrapper.setProps({ selected: true });

    expect(wrapper.classes()).toContain("configuration-section--selected");
  });

  it("marks the section highlighted on request", async () => {
    const wrapper = mountSection();
    expect(wrapper.classes()).not.toContain("configuration-section--highlighted");

    await wrapper.setProps({ highlighted: true });

    expect(wrapper.classes()).toContain("configuration-section--highlighted");
  });

  it("shows the required mark only for a required section", async () => {
    const wrapper = mountSection();
    expect(wrapper.text()).not.toContain("Required");

    await wrapper.setProps({ section: { ...SECTION, isRequired: true } });

    expect(wrapper.text()).toContain("Required");
  });

  it("shows the picked value at the end of the head only when there is one", async () => {
    const wrapper = mountSection();
    expect(wrapper.find('[data-test-id="section-subtitle"]').exists()).toBe(false);

    await wrapper.setProps({ valueText: "Vanilla" });

    expect(wrapper.get('[data-test-id="section-subtitle"]').text()).toBe("Vanilla");
  });

  it("shows the validation error under the title", async () => {
    const wrapper = mountSection();
    expect(wrapper.find('[data-test-id="section-error"]').exists()).toBe(false);

    await wrapper.setProps({ error: "Section is required" });

    expect(wrapper.get('[data-test-id="section-error"]').text()).toBe("Section is required");
  });

  it("shows the options count with plural forms when it is set", async () => {
    const wrapper = mountSection();
    expect(wrapper.find('[data-test-id="section-options-count"]').exists()).toBe(false);

    await wrapper.setProps({ optionsCount: 12 });
    expect(wrapper.get('[data-test-id="section-options-count"]').text()).toBe("12 options");

    await wrapper.setProps({ optionsCount: 1 });
    expect(wrapper.get('[data-test-id="section-options-count"]').text()).toBe("1 option");
  });

  it("omits the description when the section has none", () => {
    const wrapper = mountSection({ section: { ...SECTION, description: null } });

    expect(wrapper.find('[data-test-id="section-description"]').exists()).toBe(false);
  });
});
