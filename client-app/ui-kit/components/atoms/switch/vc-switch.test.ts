import { mount } from "@vue/test-utils";
import { describe, expect, it, onTestFinished, vi } from "vitest";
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

  it("hides the label button from assistive technology", () => {
    const wrapper = mountSwitch({ ariaLabel: "Notifications", label: "Notifications" });

    expect(wrapper.get(".vc-switch__label").attributes("aria-hidden")).toBe("true");
  });
});

describe("VcSwitch accessible name", () => {
  it("prefers ariaLabel over the name and the visible label", () => {
    const track = mountSwitch({ ariaLabel: "Show last year", name: "lastYear", label: "Last year" }).get(
      "[role='switch']",
    );

    expect(track.attributes("aria-label")).toBe("Show last year");
    expect(track.attributes("aria-labelledby")).toBeUndefined();
  });

  it("falls back to the name over the visible label", () => {
    const track = mountSwitch({ name: "lastYear", label: "Last year" }).get("[role='switch']");

    expect(track.attributes("aria-label")).toBe("lastYear");
    expect(track.attributes("aria-labelledby")).toBeUndefined();
  });

  it.each([
    ["label prop", { label: "Show unread only" }, {}],
    ["default slot", {}, { default: "Show unread only" }],
  ])("is named by its visible %s without ariaLabel or name", (_, props, slots) => {
    const wrapper = mountSwitch(props, slots);
    const track = wrapper.get("[role='switch']");
    const label = wrapper.get(".vc-switch__label");

    expect(track.attributes("aria-label")).toBeUndefined();
    expect(label.attributes("id")).toBeTruthy();
    expect(track.attributes("aria-labelledby")).toBe(label.attributes("id"));
    expect(label.text()).toBe("Show unread only");
  });

  it("points at no label when there is none", () => {
    silenceWarnings();
    const track = mountSwitch().get("[role='switch']");

    expect(track.attributes("aria-label")).toBeUndefined();
    expect(track.attributes("aria-labelledby")).toBeUndefined();
  });

  it("gives every instance its own label id", () => {
    const first = mountSwitch({ label: "First" }).get("[role='switch']").attributes("aria-labelledby");
    const second = mountSwitch({ label: "Second" }).get("[role='switch']").attributes("aria-labelledby");

    expect(first).not.toBe(second);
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

    expect(warn).toHaveBeenCalledWith(expect.stringContaining("VcSwitch"));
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

    (wrapper.get("[role='switch']").element as HTMLButtonElement).click();
    (wrapper.get(".vc-switch__label").element as HTMLButtonElement).click();

    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
    expect(wrapper.emitted("change")).toBeUndefined();
  });
});
