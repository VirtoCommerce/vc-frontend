import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { BREAKPOINTS } from "@/ui-kit/constants";
import VcWidget from "./vc-widget.vue";

const KIT_STYLES = path.join(path.dirname(fileURLToPath(import.meta.url)), "vc-widget.scss");
const SOFT_STYLES = path.join(process.cwd(), "client-app/designs/soft/blocks/vc-widget.scss");
const BREAKPOINT_NAMES = Object.keys(BREAKPOINTS) as BreakpointsType[];

enableAutoUnmount(afterEach);

function mountWidget(props: InstanceType<typeof VcWidget>["$props"] = {}) {
  return mount(VcWidget, {
    props: { title: "Orders", ...props },
    slots: { default: "Body" },
    global: { stubs: { VcIcon: true, VcShape: true } },
  });
}

describe("VcWidget seamless", () => {
  it("draws its plate by default", () => {
    expect(mountWidget().classes()).not.toContain("vc-widget--seamless");
  });

  it("marks a seamless widget with its modifier", () => {
    expect(mountWidget({ seamless: true }).classes()).toContain("vc-widget--seamless");
  });

  it("keeps the header and the body of a seamless widget", () => {
    const wrapper = mountWidget({ seamless: true });

    expect(wrapper.find(".vc-widget__title").text()).toBe("Orders");
    expect(wrapper.find(".vc-widget__slot").text()).toBe("Body");
  });
});

describe("VcWidget seamlessBelow", () => {
  it.each(BREAKPOINT_NAMES)("marks the widget with its step: %s", (seamlessBelow) => {
    expect(mountWidget({ seamlessBelow }).classes()).toContain(`vc-widget--seamless-below--${seamlessBelow}`);
  });

  it.each([{}, { seamless: true, seamlessBelow: "lg" as const }])("adds no step modifier with %o", (props) => {
    expect(mountWidget(props).classes().join(" ")).not.toContain("seamless-below");
  });

  it.each([
    ["the kit", KIT_STYLES],
    ["soft", SOFT_STYLES],
  ])("has a rule for every breakpoint in %s", (_, file) => {
    const list = /@each \$breakpoint in ([^{]+)\{\s*&--seamless-below--/.exec(readFileSync(file, "utf8"))?.[1] ?? "";

    expect(list.split(",").map((name) => name.trim().replace(/"/g, ""))).toEqual(BREAKPOINT_NAMES);
  });
});
