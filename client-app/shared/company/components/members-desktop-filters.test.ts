import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import MembersDesktopFilters from "./members-desktop-filters.vue";
import type { FacetItemType } from "@/core/types";

const { FacetItemStub } = await vi.hoisted(async () => {
  const vue = await import("vue");
  return {
    FacetItemStub: vue.defineComponent({
      props: { modelValue: { type: Object, required: true } },
      emits: ["update:modelValue"],
      setup: () => () => vue.h("div"),
    }),
  };
});

vi.mock("@/shared/common", () => ({ FacetItem: FacetItemStub }));

const ButtonStub = defineComponent({
  props: { disabled: Boolean },
  emits: { click: () => true },
  template: "<button @click=\"$emit('click')\"><slot /><slot name='append' /></button>",
});
const BadgeStub = defineComponent({ props: { color: String }, template: "<span><slot /></span>" });
const HeaderStub = defineComponent({ emits: { close: () => true }, template: "<div><slot /></div>" });
const FooterStub = defineComponent({ template: "<div><slot /></div>" });

const facets: FacetItemType[] = [
  { label: "Role", paramName: "roleId", type: "terms", values: [{ label: "Buyer", value: "buyer", selected: false }] },
  { label: "Status", paramName: "status", type: "terms", values: [{ label: "New", value: "new", selected: false }] },
];

enableAutoUnmount(afterEach);

function mountFilters(props: Partial<InstanceType<typeof MembersDesktopFilters>["$props"]> = {}) {
  const wrapper = mount(MembersDesktopFilters, {
    attachTo: document.body,
    props: { facets, open: true, appliedCount: 1, dirty: true, loading: false, ...props },
    global: {
      mocks: { $t: (key: string) => key },
      stubs: {
        VcButton: ButtonStub,
        VcBadge: BadgeStub,
        VcDialog: { template: "<div><slot /></div>" },
        VcDialogHeader: HeaderStub,
        VcDialogContent: { template: "<div><slot /></div>" },
        VcDialogFooter: FooterStub,
      },
    },
  });
  const footerButtons = () => wrapper.findComponent(FooterStub).findAllComponents(ButtonStub);

  return {
    wrapper,
    trigger: () => wrapper.findComponent(ButtonStub),
    reset: () => footerButtons()[0],
    cancel: () => footerButtons()[1],
    apply: () => footerButtons()[2],
  };
}

function press(element: Element) {
  element.dispatchEvent(new Event("pointerdown", { bubbles: true }));
  element.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
}

describe("MembersDesktopFilters", () => {
  it.each([
    [false, true],
    [true, false],
  ])("toggles the panel with the trigger: open %s asks for %s", async (open, expected) => {
    const { wrapper, trigger } = mountFilters({ open });

    expect(wrapper.findComponent(HeaderStub).exists()).toBe(open);
    await trigger().trigger("click");
    expect(wrapper.emitted("update:open")).toEqual([[expected]]);
    expect(wrapper.emitted("hide")).toBeUndefined();
  });

  it("closes on a click outside without asking to reset the selection", () => {
    const { wrapper } = mountFilters();

    press(document.body);

    expect(wrapper.emitted("update:open")).toEqual([[false]]);
    expect(wrapper.emitted("hide")).toBeUndefined();
    expect(wrapper.emitted("update:facets")).toBeUndefined();
  });

  it("does not take a press on the trigger for a click outside", () => {
    const { wrapper, trigger } = mountFilters();

    press(trigger().element);

    // One request from the trigger itself, none from the outside click.
    expect(wrapper.emitted("update:open")).toEqual([[false]]);
  });

  it("stays open on a click inside", () => {
    const { wrapper } = mountFilters();

    press(wrapper.findComponent(HeaderStub).element);

    expect(wrapper.emitted("update:open")).toBeUndefined();
  });

  it("asks to hide with the close button and with cancel", async () => {
    const { wrapper, cancel } = mountFilters();

    wrapper.findComponent(HeaderStub).vm.$emit("close");
    expect(wrapper.emitted("hide")).toHaveLength(1);

    await cancel().trigger("click");
    expect(wrapper.emitted("hide")).toHaveLength(2);
    expect(wrapper.emitted("apply")).toBeUndefined();
    expect(wrapper.emitted("reset")).toBeUndefined();
  });

  it.each(["apply", "reset"] as const)("emits %s before hide", async (action) => {
    const calls: string[] = [];
    const buttons = mountFilters({
      onApply: () => calls.push("apply"),
      onReset: () => calls.push("reset"),
      onHide: () => calls.push("hide"),
    });

    await buttons[action]().trigger("click");

    expect(calls).toEqual([action, "hide"]);
  });

  it.each([
    { appliedCount: 0, dirty: false, disabled: [true, true, true] },
    { appliedCount: 1, dirty: false, disabled: [false, false, true] },
    { appliedCount: 0, dirty: true, disabled: [false, false, false] },
  ])("with $appliedCount applied and dirty $dirty disables reset, cancel, apply: $disabled", (row) => {
    const { reset, cancel, apply } = mountFilters({ appliedCount: row.appliedCount, dirty: row.dirty });

    expect([reset(), cancel(), apply()].map((button) => button.props("disabled"))).toEqual(row.disabled);
  });

  it("replaces only the changed facet", () => {
    const { wrapper } = mountFilters();
    const changed = { ...facets[1], values: [{ ...facets[1].values[0], selected: true }] };

    wrapper.findAllComponents(FacetItemStub)[1].vm.$emit("update:modelValue", changed);

    expect(wrapper.emitted("update:facets")).toEqual([[[facets[0], changed]]]);
  });

  it("counts the applied facets on the trigger, and disables it while loading", async () => {
    const { wrapper, trigger } = mountFilters({ appliedCount: 2, open: false });

    expect(wrapper.findComponent(BadgeStub).text()).toBe("2");
    expect(wrapper.findComponent(BadgeStub).props("color")).toBe("primary");
    expect(trigger().props("disabled")).toBe(false);

    await wrapper.setProps({ loading: true });
    expect(wrapper.findComponent(BadgeStub).props("color")).toBe("neutral");
    expect(trigger().props("disabled")).toBe(true);

    await wrapper.setProps({ appliedCount: 0 });
    expect(wrapper.findComponent(BadgeStub).exists()).toBe(false);
  });
});
