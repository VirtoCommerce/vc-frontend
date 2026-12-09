import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { h, nextTick } from "vue";
import { afterContentSettles, describeScrollBox as describeBox } from "@/ui-kit/test-mocks/describe-scroll-box.mock";
import VcScrollbar from "./vc-scrollbar.vue";

enableAutoUnmount(afterEach);

function mountScrollbar(rows: number, props: Record<string, unknown> = {}) {
  return mount(VcScrollbar, {
    attachTo: document.body,
    props: { vertical: true, ...props },
    slots: { default: () => Array.from({ length: rows }, (_, index) => h("p", `row ${index}`)) },
  });
}

describe("VcScrollbar", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("edge events", () => {
    it("reports the bottom on mount when the content fits", async () => {
      const wrapper = mountScrollbar(1);

      describeBox(wrapper.element as HTMLElement, { clientHeight: 400, scrollHeight: 400, scrollTop: 0 });
      await nextTick();
      await afterContentSettles();

      expect(wrapper.emitted("reachBottom")).toHaveLength(1);
    });

    it.each([
      ["no box at all", undefined],
      ["a height-collapsed region", { clientHeight: 0, scrollHeight: 0, scrollTop: 0, clientWidth: 300 }],
      ["a width-collapsed region", { clientHeight: 400, scrollHeight: 400, scrollTop: 0, clientWidth: 0 }],
    ])("says nothing about the edges of %s", async (_label, box) => {
      const wrapper = mountScrollbar(1, { horizontal: true });

      if (box) {
        describeBox(wrapper.element as HTMLElement, box);
      }

      await nextTick();
      await afterContentSettles();

      expect(wrapper.emitted("reachBottom")).toBeUndefined();
      expect(wrapper.emitted("reachRight")).toBeUndefined();
    });

    it.each<[string, { vertical?: boolean; horizontal?: boolean; disabled?: boolean }, Record<string, number>]>([
      ["vertical only", { vertical: true }, { reachBottom: 1, reachRight: 0 }],
      ["horizontal only", { horizontal: true }, { reachBottom: 0, reachRight: 1 }],
      ["disabled", { vertical: true, horizontal: true, disabled: true }, { reachBottom: 0, reachRight: 0 }],
    ])("announces only the edges of the axes it scrolls: %s", async (_label, props, expected) => {
      const wrapper = mountScrollbar(1, { vertical: false, ...props });

      describeBox(wrapper.element as HTMLElement, { clientHeight: 400, scrollHeight: 400, scrollTop: 0 });
      await nextTick();
      await afterContentSettles();

      expect(wrapper.emitted("reachBottom")?.length ?? 0).toBe(expected.reachBottom);
      expect(wrapper.emitted("reachRight")?.length ?? 0).toBe(expected.reachRight);
    });

    it("announces the bottom when the vertical axis is turned on after mount", async () => {
      const wrapper = mountScrollbar(1, { vertical: false, horizontal: true });

      describeBox(wrapper.element as HTMLElement, { clientHeight: 400, scrollHeight: 400, scrollTop: 0 });
      await afterContentSettles();

      expect(wrapper.emitted("reachBottom")).toBeUndefined();

      await wrapper.setProps({ vertical: true });
      await afterContentSettles();

      expect(wrapper.emitted("reachBottom")).toHaveLength(1);
    });

    it("re-arms the bottom when content is appended below the viewport", async () => {
      const wrapper = mountScrollbar(1);
      const element = wrapper.element as HTMLElement;

      describeBox(element, { clientHeight: 100, scrollHeight: 100, scrollTop: 0 });
      await afterContentSettles();

      expect(wrapper.emitted("reachBottom")).toHaveLength(1);

      describeBox(element, { clientHeight: 100, scrollHeight: 500, scrollTop: 0 });
      element.appendChild(document.createElement("p"));
      await afterContentSettles();

      expect(wrapper.emitted("reachBottom")).toHaveLength(1);

      describeBox(element, { clientHeight: 100, scrollHeight: 500, scrollTop: 400 });
      element.dispatchEvent(new Event("scroll"));
      await nextTick();

      expect(wrapper.emitted("reachBottom")).toHaveLength(2);
    });

    it.each([
      ["a horizontal-only scrollbar", { horizontal: true }],
      ["a disabled scrollbar", { vertical: true, disabled: true }],
      ["a scrollbar with no axis turned on", {}],
    ])("stays quiet about the bottom on %s", async (_label, props) => {
      const wrapper = mountScrollbar(1, { vertical: false, ...props });

      describeBox(wrapper.element as HTMLElement, { clientHeight: 400, scrollHeight: 400, scrollTop: 0 });
      await afterContentSettles();

      expect(wrapper.emitted("reachBottom")).toBeUndefined();
    });

    it("does not repeat while the viewport stays at the bottom", async () => {
      const wrapper = mountScrollbar(1);
      const element = wrapper.element as HTMLElement;

      describeBox(element, { clientHeight: 100, scrollHeight: 100, scrollTop: 0 });
      await afterContentSettles();

      expect(wrapper.emitted("reachBottom")).toHaveLength(1);

      // Provoke a re-measurement (a role change is not growth); without it this passes with the `!isAtBottom` arrival check deleted.
      element.firstElementChild?.setAttribute("role", "none");
      await afterContentSettles();

      expect(wrapper.emitted("reachBottom")).toHaveLength(1);
    });

    it("still emits from a real scroll", async () => {
      const wrapper = mountScrollbar(20);
      const element = wrapper.element as HTMLElement;

      describeBox(element, { clientHeight: 100, scrollHeight: 500, scrollTop: 0 });
      await afterContentSettles();

      expect(wrapper.emitted("reachBottom")).toBeUndefined();

      describeBox(element, { clientHeight: 100, scrollHeight: 500, scrollTop: 400 });
      element.dispatchEvent(new Event("scroll"));
      await nextTick();

      expect(wrapper.emitted("reachBottom")).toHaveLength(1);
    });

    // Measured in Chrome at 125% device pixels and 110% zoom: the end of the scroll sits 0.55px short.
    it.each([
      ["reached, under a pixel short", 165.4545, 1],
      ["reached, exactly a pixel short", 165, 1],
      ["not reached, two pixels short", 164, 0],
    ])("counts the bottom as %s", async (_label, scrollTop, emitted) => {
      const wrapper = mountScrollbar(20);
      const element = wrapper.element as HTMLElement;

      describeBox(element, { clientHeight: 192, scrollHeight: 358, scrollTop: 0 });
      await afterContentSettles();

      describeBox(element, { clientHeight: 192, scrollHeight: 358, scrollTop });
      element.dispatchEvent(new Event("scroll"));
      await nextTick();

      expect(wrapper.emitted("reachBottom")?.length ?? 0).toBe(emitted);
    });

    // 358 - 192 - 50 - 1 = 115: the threshold plus the sub-pixel allowance.
    it.each([
      ["within it", 115, 1],
      ["beyond it", 110, 0],
    ])("counts the bottom within `edge-threshold` when the scroll stops %s", async (_label, scrollTop, emitted) => {
      const wrapper = mountScrollbar(20, { edgeThreshold: 50 });
      const element = wrapper.element as HTMLElement;

      describeBox(element, { clientHeight: 192, scrollHeight: 358, scrollTop: 0 });
      await afterContentSettles();

      describeBox(element, { clientHeight: 192, scrollHeight: 358, scrollTop });
      element.dispatchEvent(new Event("scroll"));
      await nextTick();

      expect(wrapper.emitted("reachBottom")?.length ?? 0).toBe(emitted);
    });

    it.each<[string, "reachTop" | "reachLeft" | "reachRight", number, number, number, number, number]>([
      ["top reached, under a pixel short", "reachTop", 100, 0.55, 0, 0, 1],
      ["top not reached, two pixels short", "reachTop", 100, 2, 0, 0, 0],
      ["left reached, under a pixel short", "reachLeft", 0, 0, 100, 0.55, 1],
      ["left not reached, two pixels short", "reachLeft", 0, 0, 100, 2, 0],
      ["right reached, under a pixel short", "reachRight", 0, 0, 0, 299.45, 1],
      ["right not reached, two pixels short", "reachRight", 0, 0, 0, 298, 0],
    ])("counts the %s", async (_label, event, top, nextTop, left, nextLeft, emitted) => {
      const wrapper = mountScrollbar(1, { horizontal: true });
      const element = wrapper.element as HTMLElement;
      const box = { clientHeight: 100, scrollHeight: 400, clientWidth: 300, scrollWidth: 600 };

      describeBox(element, { ...box, scrollTop: top });
      Object.defineProperty(element, "scrollLeft", { value: left, writable: true, configurable: true });
      await afterContentSettles();

      const before = wrapper.emitted(event)?.length ?? 0;

      describeBox(element, { ...box, scrollTop: nextTop });
      Object.defineProperty(element, "scrollLeft", { value: nextLeft, writable: true, configurable: true });
      element.dispatchEvent(new Event("scroll"));
      await nextTick();

      expect(wrapper.emitted(event)?.length ?? 0).toBe(before + emitted);
    });

    it("emits the scroll payload only when something actually scrolled", async () => {
      const wrapper = mountScrollbar(1);
      const element = wrapper.element as HTMLElement;

      describeBox(element, { clientHeight: 100, scrollHeight: 100, scrollTop: 0 });
      await afterContentSettles();

      expect(wrapper.emitted("scroll")).toBeUndefined();

      element.dispatchEvent(new Event("scroll"));
      await nextTick();

      expect(wrapper.emitted("scroll")).toHaveLength(1);
      expect(wrapper.emitted("scroll")?.[0][0]).toMatchObject({ isAtBottom: true, isAtTop: true });
    });
  });

  describe("stable gutter", () => {
    const STABLE_GUTTER = "vc-scrollbar--stable-gutter";

    function spyOnGutterWarning() {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      onTestFinished(() => warn.mockRestore());

      return () =>
        warn.mock.calls.filter(([message]) =>
          String(message).includes("Drop `stable-gutter`, or add `vertical` if the region also scrolls vertically."),
        ).length;
    }

    it("has no modifier class without the prop", () => {
      expect(mountScrollbar(1).classes()).not.toContain(STABLE_GUTTER);
    });

    it("has the modifier class with `stable-gutter`", () => {
      expect(mountScrollbar(1, { stableGutter: true }).classes()).toContain(STABLE_GUTTER);
    });

    it.each<[string, Record<string, unknown>, number]>([
      ["warns once on a horizontal-only region", { horizontal: true, stableGutter: true }, 1],
      [
        "does not warn on a region that also scrolls vertically",
        { vertical: true, horizontal: true, stableGutter: true },
        0,
      ],
      ["does not warn with no axis set", { stableGutter: true }, 0],
      ["does not warn on a horizontal-only region without the prop", { horizontal: true }, 0],
    ])("%s, and not after `horizontal` changes", async (_label, props, expected) => {
      const warnings = spyOnGutterWarning();
      const wrapper = mountScrollbar(1, { vertical: false, ...props });

      expect(warnings()).toBe(expected);

      await wrapper.setProps({ horizontal: !props.horizontal });
      await afterContentSettles();

      expect(warnings()).toBe(expected);
    });
  });

  describe("auto tab stop", () => {
    async function mountOverflowing(slot: () => unknown, props: Record<string, unknown> = {}) {
      const wrapper = mount(VcScrollbar, {
        attachTo: document.body,
        props: { vertical: true, ...props },
        slots: { default: slot },
      });

      describeBox(wrapper.element as HTMLElement, { clientHeight: 100, scrollHeight: 500, scrollTop: 0 });
      await afterContentSettles();

      return wrapper;
    }

    it("makes an overflowing region with nothing focusable in it keyboard-reachable", async () => {
      const wrapper = await mountOverflowing(() => h("p", "row"));

      expect(wrapper.attributes("tabindex")).toBe("0");
    });

    it.each([
      ["on the region itself", () => h("p", "row"), { role: "listbox" }],
      ["on a list inside it", () => h("ul", { role: "listbox" }, [h("li", { role: "option" }, "row")]), {}],
      [
        "on a list of buttons taken out of the tab order",
        () => h("ul", { role: "listbox" }, [h("button", { role: "option", tabindex: -1 }, "row")]),
        {},
      ],
    ])("keeps the region out of the tab order when the listbox role sits %s", async (_label, slot, props) => {
      const wrapper = await mountOverflowing(slot, props);

      expect(wrapper.attributes("tabindex")).toBe("-1");
    });

    it("stays a tab stop around an interactive role nested deeper than its direct child", async () => {
      const wrapper = await mountOverflowing(() =>
        h("div", [h("p", "terms"), h("div", [h("input", { role: "combobox", disabled: true })])]),
      );

      expect(wrapper.attributes("tabindex")).toBe("0");
    });

    it("keeps a listbox region out of the tab order before it overflows", async () => {
      const wrapper = mount(VcScrollbar, {
        attachTo: document.body,
        props: { vertical: true },
        slots: { default: () => h("ul", { role: "listbox" }, [h("li", { role: "option" }, "row")]) },
      });

      describeBox(wrapper.element as HTMLElement, { clientHeight: 0, scrollHeight: 0, scrollTop: 0 });
      await afterContentSettles();

      expect(wrapper.attributes("tabindex")).toBe("-1");
    });

    it("leaves a region that fits and holds no interactive role without a tabindex", async () => {
      const wrapper = mountScrollbar(1);

      describeBox(wrapper.element as HTMLElement, { clientHeight: 100, scrollHeight: 100, scrollTop: 0 });
      await afterContentSettles();

      expect(wrapper.attributes("tabindex")).toBeUndefined();
    });

    it("leaves an overflowing listbox with a focusable descendant without a tabindex", async () => {
      const wrapper = await mountOverflowing(() =>
        h("ul", { role: "listbox", tabindex: 0 }, [h("li", { role: "option" }, "row")]),
      );

      expect(wrapper.attributes("tabindex")).toBeUndefined();
    });

    it.each<[string, string[], string | undefined]>([
      ["tabindex=-2 is not a tab stop", ["-2"], "-1"],
      ["tabindex=-0 is a tab stop", ["-0"], undefined],
      ["a non-negative tabindex after a negative candidate is a tab stop", ["-2", "0"], undefined],
    ])("%s", async (_label, tabindices, expected) => {
      const wrapper = await mountOverflowing(() =>
        h(
          "ul",
          { role: "listbox" },
          tabindices.map((tabindex, index) => h("li", { role: "option", tabindex }, `row ${index}`)),
        ),
      );

      expect(wrapper.attributes("tabindex")).toBe(expected);
    });

    describe("a press on a region kept out of the Tab order", () => {
      const listbox = () => h("ul", { role: "listbox" }, [h("li", { role: "option", class: "row" }, "row")]);

      function press(target: Element, button = 0): MouseEvent {
        const event = new MouseEvent("mousedown", { bubbles: true, cancelable: true, button });
        target.dispatchEvent(event);

        return event;
      }

      it("does not focus the region when its own area is pressed", async () => {
        const wrapper = await mountOverflowing(listbox);

        expect(press(wrapper.get(".row").element).defaultPrevented).toBe(true);
      });

      it("leaves a press on a focusable descendant alone", async () => {
        const wrapper = await mountOverflowing(() =>
          h("ul", { role: "listbox" }, [h("button", { role: "option", tabindex: -1, class: "row" }, "row")]),
        );

        expect(press(wrapper.get(".row").element).defaultPrevented).toBe(false);
      });

      it("leaves a press alone on a region that is a tab stop", async () => {
        const wrapper = await mountOverflowing(listbox, { focusable: true });

        expect(press(wrapper.get(".row").element).defaultPrevented).toBe(false);
      });

      it("does not focus the region when its padding is pressed", async () => {
        const wrapper = await mountOverflowing(listbox);

        expect(press(wrapper.element).defaultPrevented).toBe(true);
      });

      it("leaves the middle button alone and still guards the right, back and forward ones", async () => {
        const wrapper = await mountOverflowing(listbox);
        const row = wrapper.get(".row").element;

        expect(press(row, 1).defaultPrevented).toBe(false);
        expect([2, 3, 4].map((button) => press(row, button).defaultPrevented)).toEqual([true, true, true]);
      });

      it("leaves text beside the interactive container selectable", async () => {
        const wrapper = await mountOverflowing(() => [h("p", { class: "note" }, "note"), listbox()]);

        expect(press(wrapper.get(".note").element).defaultPrevented).toBe(false);
      });

      it("leaves text beside the container selectable inside an outer interactive container", async () => {
        const outer = document.createElement("div");
        outer.setAttribute("role", "menu");
        document.body.appendChild(outer);
        onTestFinished(() => outer.remove());

        const wrapper = mount(VcScrollbar, {
          attachTo: outer,
          props: { vertical: true },
          slots: { default: () => [h("p", { class: "note" }, "note"), listbox()] },
        });

        describeBox(wrapper.element as HTMLElement, { clientHeight: 100, scrollHeight: 500, scrollTop: 0 });
        await afterContentSettles();

        expect(press(wrapper.get(".note").element).defaultPrevented).toBe(false);
      });

      it("leaves a press alone on a region a consumer took out of the Tab order itself", async () => {
        const wrapper = mount(VcScrollbar, {
          attachTo: document.body,
          props: { vertical: true },
          attrs: { tabindex: "-1", role: "menubar" },
          slots: { default: () => h("a", { href: "#", role: "menuitem" }, "link") },
        });

        describeBox(wrapper.element as HTMLElement, { clientHeight: 100, scrollHeight: 500, scrollTop: 0 });
        await afterContentSettles();

        expect(press(wrapper.element).defaultPrevented).toBe(false);
      });

      it("leaves a press alone on a region a consumer made a tab stop", async () => {
        const wrapper = mount(VcScrollbar, {
          attachTo: document.body,
          props: { vertical: true },
          attrs: { tabindex: "0" },
          slots: { default: listbox },
        });

        describeBox(wrapper.element as HTMLElement, { clientHeight: 100, scrollHeight: 500, scrollTop: 0 });
        await afterContentSettles();

        expect(press(wrapper.get(".row").element).defaultPrevented).toBe(false);
      });

      it("leaves a press alone on a region without an interactive role", async () => {
        const wrapper = await mountOverflowing(() => h("p", { class: "row" }, "row"));

        expect(press(wrapper.get(".row").element).defaultPrevented).toBe(false);
      });
    });
  });
});
