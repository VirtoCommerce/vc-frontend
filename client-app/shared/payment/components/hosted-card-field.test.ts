import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent } from "vue";
import HostedCardField from "./hosted-card-field.vue";
import type { VueWrapper } from "@vue/test-utils";
import VcLabel from "@/ui-kit/components/atoms/label/vc-label.vue";

const VcInputDetails = defineComponent({
  name: "VcInputDetails",
  props: { id: { type: String, default: undefined }, message: { type: String, default: undefined } },
  template: "<div :id='id'>{{ message }}</div>",
});

let wrapper: VueWrapper | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

function mountField(props: { invalid?: boolean; errorMessage?: string } = {}) {
  wrapper = mount(HostedCardField, {
    props: { id: "cardNumber-container", label: "Card number", provider: "datatrans", ...props },
    attachTo: document.body,
    global: { components: { VcLabel }, stubs: { VcInputDetails } },
  });

  return wrapper.get("fieldset").element;
}

function referenced(host: Element, attribute: string): string | undefined {
  return document.getElementById(host.getAttribute(attribute) ?? "")?.textContent?.trim();
}

describe("HostedCardField", () => {
  it("names the card host after its label and keeps the id the SDK mounts into", () => {
    const host = mountField();

    expect(host.id).toBe("cardNumber-container");
    expect(host.hasAttribute("role")).toBe(false);
    expect(referenced(host, "aria-labelledby")).toContain("Card number");
    expect(host.hasAttribute("aria-describedby")).toBe(false);
  });

  it("describes the card host by its error while the error shows", () => {
    const host = mountField({ invalid: true, errorMessage: "Enter a valid card number" });

    expect(referenced(host, "aria-describedby")).toBe("Enter a valid card number");
  });

  it("does not describe the card host by an error while the field is valid", () => {
    const host = mountField({ errorMessage: "Enter a valid card number" });

    expect(host.hasAttribute("aria-describedby")).toBe(false);
  });
});
