import { mount } from "@vue/test-utils";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import VcSwitch from "./vc-switch.vue";
import type { ComponentMountingOptions } from "@vue/test-utils";

type MountOptionsType = ComponentMountingOptions<typeof VcSwitch>;

function mountSwitch(props: MountOptionsType["props"] = {}, slots: MountOptionsType["slots"] = {}) {
  return mount(VcSwitch, { props, slots });
}

function silenceWarnings() {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  onTestFinished(() => warn.mockRestore());
  return warn;
}

describe("VcSwitch role and state", () => {
  it("exposes the track as the one switch", () => {
    const wrapper = mountSwitch({ ariaLabel: "Notifications" }, { default: "Notifications" });
    const switches = wrapper.findAll("[role='switch']");

    expect(switches).toHaveLength(1);
    expect(switches[0].classes()).toContain("vc-switch__bg");
  });

  it.each([
    ["is not bound", {}],
    ["is bound to undefined", { modelValue: undefined }],
  ])("is off when the model value %s", (_, props) => {
    const wrapper = mountSwitch({ ariaLabel: "Notifications", ...props });

    expect(wrapper.get("[role='switch']").attributes("aria-checked")).toBe("false");
  });

  it("follows the model value after each click", async () => {
    const wrapper = mountSwitch({
      ariaLabel: "Notifications",
      modelValue: false,
      "onUpdate:modelValue": (value?: boolean) => void wrapper.setProps({ modelValue: value }),
    });
    const track = wrapper.get("[role='switch']");

    await track.trigger("click");
    expect(track.attributes("aria-checked")).toBe("true");

    await track.trigger("click");
    expect(track.attributes("aria-checked")).toBe("false");
  });

  it("hides the label button from assistive technology and gives it no name of its own", () => {
    const label = mountSwitch({ ariaLabel: "Notifications", name: "notifications", label: "Notifications" }).get(
      ".vc-switch__label",
    );

    expect(label.attributes("aria-hidden")).toBe("true");
    expect(label.attributes("aria-label")).toBeUndefined();
  });
});

describe("VcSwitch accessible name", () => {
  it("prefers ariaLabel over the visible label and the name", () => {
    const track = mountSwitch({ ariaLabel: "Show last year", name: "lastYear", label: "Last year" }).get(
      "[role='switch']",
    );

    expect(track.attributes("aria-label")).toBe("Show last year");
    expect(track.attributes("aria-labelledby")).toBeUndefined();
  });

  it.each([
    ["label prop", { label: "Last year" }, {}],
    ["default slot", {}, { default: "Last year" }],
  ])("keeps ariaLabel over a visible %s without a name", (_, props, slots) => {
    const track = mountSwitch({ ariaLabel: "Last year: Monthly sales", ...props }, slots).get("[role='switch']");

    expect(track.attributes("aria-label")).toBe("Last year: Monthly sales");
    expect(track.attributes("aria-labelledby")).toBeUndefined();
  });

  it.each([
    ["label prop", { label: "Show unread only" }, {}],
    ["default slot", {}, { default: "Show unread only" }],
  ])("is named by its visible %s, also over a name", (_, props, slots) => {
    const wrapper = mountSwitch({ name: "unreadOnly", ...props }, slots);
    const track = wrapper.get("[role='switch']");
    const label = wrapper.get(".vc-switch__label");

    expect(track.attributes("aria-label")).toBeUndefined();
    expect(label.attributes("id")).toBeTruthy();
    expect(track.attributes("aria-labelledby")).toBe(label.attributes("id"));
    expect(label.text()).toBe("Show unread only");
  });

  it("falls back to the name without a visible label", () => {
    const track = mountSwitch({ name: "unreadOnly" }).get("[role='switch']");

    expect(track.attributes("aria-label")).toBe("unreadOnly");
    expect(track.attributes("aria-labelledby")).toBeUndefined();
  });

  it("points at no label when there is none", () => {
    silenceWarnings();
    const track = mountSwitch().get("[role='switch']");

    expect(track.attributes("aria-label")).toBeUndefined();
    expect(track.attributes("aria-labelledby")).toBeUndefined();
  });

  it("gives every instance its own label id", () => {
    const first = mountSwitch({ label: "Show unread only" }).get("[role='switch']").attributes("aria-labelledby");
    const second = mountSwitch({ label: "Show unread only" }).get("[role='switch']").attributes("aria-labelledby");

    expect(first).toBeTruthy();
    expect(first).not.toBe(second);
  });

  it.each([
    ["added", false],
    ["removed", true],
  ])("follows the slot label when it is %s after the first render", async (_, withLabel) => {
    const showLabel = ref(withLabel);
    const Host = defineComponent({
      setup: () => () =>
        h(VcSwitch, { name: "unreadOnly" }, showLabel.value ? { default: () => "Show unread only" } : {}),
    });
    const wrapper = mount(Host);

    showLabel.value = !withLabel;
    await nextTick();

    const track = wrapper.get("[role='switch']");
    expect(track.attributes("aria-label")).toBe(withLabel ? "unreadOnly" : undefined);
    expect(track.attributes("aria-labelledby")).toBe(
      withLabel ? undefined : wrapper.get(".vc-switch__label").attributes("id"),
    );
  });

  it.each([
    ["a label prop", { label: "Show unread only" }, {}],
    ["a default slot", {}, { default: "Show unread only" }],
    ["a name", { name: "unread" }, {}],
    ["an ariaLabel", { ariaLabel: "Show unread only" }, {}],
  ])("does not warn about a switch named by %s", (_, props, slots) => {
    const warn = silenceWarnings();

    mountSwitch(props, slots);

    expect(warn).not.toHaveBeenCalled();
  });

  it("warns about a switch with no name at all", () => {
    const warn = silenceWarnings();

    mountSwitch();

    expect(warn).toHaveBeenCalledWith(
      "VcSwitch: Switch should have ariaLabel, name, label, or slot content for accessibility",
    );
  });
});

describe("VcSwitch disabled", () => {
  it("disables both buttons", () => {
    const wrapper = mountSwitch({ ariaLabel: "Notifications", label: "Notifications", disabled: true });

    expect(wrapper.get("[role='switch']").attributes("disabled")).toBeDefined();
    expect(wrapper.get(".vc-switch__label").attributes("disabled")).toBeDefined();
  });

  it("keeps both buttons enabled by default", () => {
    const wrapper = mountSwitch({ ariaLabel: "Notifications", label: "Notifications" });

    expect(wrapper.get("[role='switch']").attributes("disabled")).toBeUndefined();
    expect(wrapper.get(".vc-switch__label").attributes("disabled")).toBeUndefined();
  });

  it("does not change on a click", () => {
    const wrapper = mountSwitch({ ariaLabel: "Notifications", label: "Notifications", disabled: true });

    // A dispatched event reaches the listener even on a disabled button, unlike .click() in jsdom.
    for (const selector of ["[role='switch']", ".vc-switch__label"]) {
      wrapper.get(selector).element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }

    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
    expect(wrapper.emitted("change")).toBeUndefined();
  });
});
