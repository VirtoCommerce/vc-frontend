import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, nextTick, ref } from "vue";
import { VcMenuList, VcProductActionsButton } from "@/ui-kit/components/molecules";
import type { MockInstance } from "vitest";

let warn: MockInstance<typeof console.warn>;

enableAutoUnmount(afterEach);

beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  warn.mockRestore();
});

function mountIn(role: "menu" | "listbox", attrs: string, setup: () => Record<string, unknown> = () => ({})) {
  return mount(
    defineComponent({
      components: { VcMenuList, VcProductActionsButton },
      setup,
      template: `<VcMenuList role="${role}" aria-label="List"><VcProductActionsButton ${attrs} /></VcMenuList>`,
    }),
    { attachTo: document.body, global: { stubs: { VcIcon: true } } },
  );
}

describe("VcProductActionsButton", () => {
  describe("outside a menu", () => {
    const PROPS = { ariaLabel: "Add to list", tooltipText: "Tooltip", ariaPressed: true };

    function expectIconButton(button: ReturnType<ReturnType<typeof mount>["get"]>) {
      expect(button.attributes("aria-label")).toBe("Add to list");
      expect(button.attributes("title")).toBe("Tooltip");
      expect(button.attributes("aria-pressed")).toBe("true");
      expect(button.attributes("role")).toBeUndefined();
      expect(button.text()).toBe("");
    }

    it("is an icon button with a name and a pressed state", () => {
      const wrapper = mount(VcProductActionsButton, { props: PROPS, global: { stubs: { VcIcon: true } } });

      expect(wrapper.element.tagName).toBe("BUTTON");
      expectIconButton(wrapper.get("button"));
    });

    it("stays an icon button in a listbox", async () => {
      const wrapper = mountIn("listbox", 'aria-label="Add to list" tooltip-text="Tooltip" aria-pressed');
      await nextTick();

      expect(wrapper.find('[role="option"]').exists()).toBe(false);
      expectIconButton(wrapper.get("button"));
    });
  });

  describe("in a menu", () => {
    it("is a menu item with the label as its text and no pressed state", async () => {
      const wrapper = mountIn("menu", 'aria-label="Add to list" tooltip-text="Tooltip" aria-pressed');
      await nextTick();

      expect(wrapper.get('[role="menuitem"]').text()).toBe("Add to list");
      expect(wrapper.find("[aria-pressed]").exists()).toBe(false);
    });

    it("takes its text from the tooltip when it has no label", () => {
      expect(mountIn("menu", 'tooltip-text="Tooltip"').get("button").text()).toBe("Tooltip");
    });

    it.each(["disabled", "loading"])("is a disabled row when %s", (state) => {
      const button = mountIn("menu", `aria-label="Add to list" ${state}`).get("button");

      expect(button.attributes("disabled")).toBeDefined();
    });

    it("emits one click per choice", async () => {
      const onClick = vi.fn();
      const wrapper = mountIn("menu", 'aria-label="Add to list" @click="onClick"', () => ({ onClick }));

      await wrapper.get("button").trigger("click");

      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("puts a class and data attributes on the row's wrapper", () => {
      const wrapper = mountIn("menu", 'aria-label="Add to list" class="mine" data-test-id="action"');
      const row = wrapper.get('[data-test-id="action"]');

      expect(row.classes()).toContain("mine");
      expect(row.element.tagName).toBe("DIV");
      expect(row.find("button").exists()).toBe(true);
    });

    it("warns once about a row without text", async () => {
      const icon = ref("heart");
      mountIn("menu", ':icon="icon"', () => ({ icon }));

      icon.value = "compare";
      await nextTick();

      expect(warn.mock.calls).toEqual([[expect.stringContaining("[VcProductActionsButton]")]]);
    });

    it("does not warn about a row with text", () => {
      mountIn("menu", 'tooltip-text="Tooltip"');

      expect(warn).not.toHaveBeenCalled();
    });
  });
});
