import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VcTabSwitch, VcTabSwitchGroup } from "@/ui-kit/components/molecules";
import ColorModeSwitch from "./color-mode-switch.vue";

const { colorMode } = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return { colorMode: ref<"light" | "dark" | "system">("system") };
});

vi.mock("@/core/composables/useDarkMode", () => ({
  useDarkMode: () => ({ colorMode }),
}));

enableAutoUnmount(afterEach);

function mountSwitch(attrs: Record<string, string> = {}) {
  return mount(ColorModeSwitch, {
    attrs,
    attachTo: document.body,
    global: {
      components: { VcTabSwitch, VcTabSwitchGroup },
      stubs: { VcIcon: true },
      mocks: { $t: (key: string) => key },
    },
  });
}

function radio(wrapper: ReturnType<typeof mountSwitch>, mode: string) {
  return wrapper.get(`[data-test-id="preferences-menu-color-mode-${mode}"] [role="radio"]`);
}

beforeEach(() => {
  colorMode.value = "system";
});

describe("ColorModeSwitch", () => {
  it("checks the stored colour mode", () => {
    colorMode.value = "dark";

    const wrapper = mountSwitch();

    expect(["light", "dark", "system"].map((mode) => radio(wrapper, mode).attributes("aria-checked"))).toEqual([
      "false",
      "true",
      "false",
    ]);
  });

  it.each([
    ["light", "system"],
    ["dark", "light"],
    ["system", "dark"],
  ] as const)("stores %s when it is chosen over %s", async (chosen, stored) => {
    colorMode.value = stored;
    const wrapper = mountSwitch();

    await radio(wrapper, chosen).trigger("click");

    expect(colorMode.value).toBe(chosen);
  });

  it("names each mode and shows its icon", () => {
    const wrapper = mountSwitch();
    const mode = (value: string) => ({
      label: radio(wrapper, value).text(),
      icon: radio(wrapper, value).get("vc-icon-stub").attributes("name"),
    });

    expect(["light", "dark", "system"].map(mode)).toEqual([
      { label: "shared.layout.header.preferences_menu.color_modes.light", icon: "sun" },
      { label: "shared.layout.header.preferences_menu.color_modes.dark", icon: "moon" },
      { label: "shared.layout.header.preferences_menu.color_modes.system", icon: "desktop-computer" },
    ]);
  });

  it("takes its name from the heading the panel points it to", () => {
    const wrapper = mountSwitch({ "aria-labelledby": "appearance-heading" });

    expect(wrapper.get('[role="radiogroup"]').attributes("aria-labelledby")).toBe("appearance-heading");
  });
});
