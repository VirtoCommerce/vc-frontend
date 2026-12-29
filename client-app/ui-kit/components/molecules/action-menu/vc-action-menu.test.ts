import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { defineComponent, nextTick, ref } from "vue";
import { createI18n } from "vue-i18n";
import { VcActionMenu, VcButton, VcMenuItem, VcPopover } from "@/ui-kit/components/molecules";
import { POPOVER_HOST_ID } from "@/ui-kit/constants";
import { Logger } from "@/ui-kit/utilities/logger";
import type { MockInstance } from "vitest";

const DEFAULT_LABEL = "Default actions";

const i18n = createI18n({
  legacy: false,
  locale: "en",
  messages: { en: { ui_kit: { labels: { actions: DEFAULT_LABEL } } } },
});

const ITEMS = `
  <VcMenuItem disabled data-test-id="locked">Locked</VcMenuItem>
  <VcMenuItem data-test-id="edit" @click="onEdit">Edit</VcMenuItem>
  <VcMenuItem data-test-id="delete">Delete</VcMenuItem>
`;

const CUSTOM_TRIGGER = `
  <template #trigger="{ triggerProps }">
    <button type="button" data-test-id="trigger" v-bind="triggerProps">Manage</button>
  </template>
`;

let popoverHost: HTMLElement;
let warn: MockInstance<typeof console.warn>;

enableAutoUnmount(afterEach);

beforeEach(() => {
  // Before the mount: the teleport resolves its target once.
  popoverHost = document.createElement("div");
  popoverHost.id = POPOVER_HOST_ID;
  document.body.appendChild(popoverHost);
  warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  popoverHost.remove();
  warn.mockRestore();
});

function mountMenu(content = ITEMS, attrs = "", setup: () => Record<string, unknown> = () => ({})) {
  return mount(
    defineComponent({
      components: { VcActionMenu, VcButton, VcMenuItem },
      setup: () => ({ onEdit: () => undefined, ...setup() }),

      template: `
        <div>
          <VcActionMenu ${attrs}>${content}</VcActionMenu>
          <button type="button" data-test-id="outside">Outside</button>
        </div>
      `,
    }),
    { attachTo: document.body, global: { plugins: [i18n], stubs: { VcIcon: true } } },
  );
}

type WrapperType = ReturnType<typeof mountMenu>;

function trigger(wrapper: WrapperType): HTMLElement {
  return wrapper.findComponent(VcActionMenu).get<HTMLElement>("button").element;
}

function menu(): HTMLElement {
  return popoverHost.querySelector<HTMLElement>('[role="menu"]')!;
}

function item(testId: string): HTMLElement {
  return popoverHost.querySelector<HTMLElement>(`[data-test-id="${testId}"] button`)!;
}

function isOpen(wrapper: WrapperType): boolean {
  return trigger(wrapper).getAttribute("aria-expanded") === "true";
}

// Not nextTick(): Vue drops an event that comes in the millisecond its listener was attached, and onClickOutside one in
// the task of the previous click.
async function flush(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 2));
}

async function open(wrapper: WrapperType): Promise<void> {
  await flush();
  trigger(wrapper).click();
  await flush();
}

function press(element: HTMLElement, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  element.dispatchEvent(event);
  return event;
}

// jsdom moves no focus on a press; a browser gives it to the nearest focusable ancestor, or to the body.
function pressMouse(element: HTMLElement): void {
  const target = element.closest<HTMLElement>("[tabindex]:not(:disabled)");

  if (target) {
    target.focus();
  } else {
    (document.activeElement as HTMLElement).blur();
  }
}

describe("VcActionMenu", () => {
  describe("opening and closing", () => {
    it("opens on click and focuses the first enabled item without scrolling the page", async () => {
      const focus = vi.spyOn(HTMLElement.prototype, "focus");
      const wrapper = mountMenu();

      await open(wrapper);

      expect(isOpen(wrapper)).toBe(true);
      expect(document.activeElement).toBe(item("edit"));
      expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
      focus.mockRestore();
    });

    it("closes on a click outside and does not move focus", async () => {
      const wrapper = mountMenu();
      await open(wrapper);
      const outside = wrapper.get<HTMLElement>('[data-test-id="outside"]').element;

      outside.focus();
      outside.click();
      await flush();

      expect(isOpen(wrapper)).toBe(false);
      expect(document.activeElement).toBe(outside);
    });

    it("closes on a choice, with focus on the trigger before the item's handler runs", async () => {
      const focused: (Element | null)[] = [];
      const wrapper = mountMenu(ITEMS, "", () => ({ onEdit: () => focused.push(document.activeElement) }));
      await open(wrapper);

      item("edit").click();
      await flush();

      expect(focused).toEqual([trigger(wrapper)]);
      expect(isOpen(wrapper)).toBe(false);
      expect(document.activeElement).toBe(trigger(wrapper));
    });

    it("stays open when a disabled item is clicked", async () => {
      const wrapper = mountMenu();
      await open(wrapper);

      // On the label: a disabled button takes no click itself, but a browser can dispatch one on its content.
      popoverHost
        .querySelector('[data-test-id="locked"] button > *')!
        .dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await flush();

      expect(isOpen(wrapper)).toBe(true);
      expect(document.activeElement).toBe(item("edit"));
    });
  });

  describe("a trigger that stops being displayed", () => {
    const observers = new Map<Element, () => void>();

    beforeEach(() => {
      vi.stubGlobal(
        "ResizeObserver",
        class {
          constructor(private readonly callback: () => void) {}

          observe(element: Element) {
            observers.set(element, this.callback);
          }

          unobserve = vi.fn();
          disconnect = vi.fn();
        },
      );
    });

    afterEach(() => {
      observers.clear();
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    // jsdom has no layout: a displayed element has a box, a `display: none` one has none.
    async function setDisplayed(wrapper: WrapperType, displayed: boolean) {
      const root = wrapper.getComponent(VcActionMenu).element as HTMLElement;
      vi.spyOn(root, "getClientRects").mockReturnValue((displayed ? [new DOMRect()] : []) as unknown as DOMRectList);
      observers.get(root)!();
      await flush();
    }

    it("closes the menu, which opens again once the trigger is back", async () => {
      const wrapper = mountMenu();
      await open(wrapper);

      await setDisplayed(wrapper, false);

      expect(isOpen(wrapper)).toBe(false);
      expect(menu()).toBeNull();

      await setDisplayed(wrapper, true);

      expect(isOpen(wrapper)).toBe(false);

      await open(wrapper);

      expect(isOpen(wrapper)).toBe(true);
      expect(document.activeElement).toBe(item("edit"));
    });

    it("stays open when the trigger only changes its size", async () => {
      const wrapper = mountMenu();
      await open(wrapper);

      await setDisplayed(wrapper, true);

      expect(isOpen(wrapper)).toBe(true);
    });
  });

  it.each([
    ["", "bottom-end"],
    ['placement="top-start"', "top-start"],
  ])("opens at its placement (%s -> %s)", (attrs, placement) => {
    const wrapper = mountMenu(ITEMS, attrs);

    expect(wrapper.findComponent(VcPopover).props("placement")).toBe(placement);
  });

  it("takes focus on opening with every item disabled, without scrolling the page, and Tab closes it", async () => {
    const wrapper = mountMenu("<VcMenuItem disabled>Locked</VcMenuItem>");
    trigger(wrapper).focus();
    const focus = vi.spyOn(HTMLElement.prototype, "focus");

    await open(wrapper);

    expect(document.activeElement).toBe(menu());
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
    focus.mockRestore();

    press(menu(), "Tab");
    await flush();

    expect(isOpen(wrapper)).toBe(false);
    expect(document.activeElement).toBe(trigger(wrapper));
  });

  describe("a press on a disabled row", () => {
    it("leaves focus on the item it was on, and the keys work", async () => {
      const wrapper = mountMenu();
      await open(wrapper);
      press(item("edit"), "ArrowDown");

      pressMouse(item("locked"));

      expect(document.activeElement).toBe(item("delete"));

      press(document.activeElement as HTMLElement, "ArrowUp");

      expect(document.activeElement).toBe(item("edit"));
    });

    it("keeps focus in a menu with no enabled item, and Escape closes it", async () => {
      const wrapper = mountMenu('<VcMenuItem disabled data-test-id="locked">Locked</VcMenuItem>');
      await open(wrapper);

      pressMouse(item("locked"));

      expect(document.activeElement).toBe(menu());

      press(menu(), "Escape");
      await flush();

      expect(isOpen(wrapper)).toBe(false);
      expect(document.activeElement).toBe(trigger(wrapper));
    });
  });

  describe("names and roles", () => {
    it("announces a menu on the ⋮ button and names both by default", async () => {
      const wrapper = mountMenu();
      await open(wrapper);

      expect(trigger(wrapper).getAttribute("aria-haspopup")).toBe("menu");
      expect(trigger(wrapper).getAttribute("aria-label")).toBe(DEFAULT_LABEL);
      expect(menu().getAttribute("aria-label")).toBe(DEFAULT_LABEL);
    });

    it("names the button and the menu with `ariaLabel`", async () => {
      const wrapper = mountMenu(ITEMS, 'aria-label="Order 7"');
      await open(wrapper);

      expect(trigger(wrapper).getAttribute("aria-label")).toBe("Order 7");
      expect(menu().getAttribute("aria-label")).toBe("Order 7");
    });

    it("announces a menu on a custom trigger and opens from it", async () => {
      const wrapper = mountMenu(`${CUSTOM_TRIGGER}<template #default>${ITEMS}</template>`);

      expect(wrapper.findComponent(VcButton).exists()).toBe(false);
      expect(trigger(wrapper).getAttribute("aria-haspopup")).toBe("menu");

      await open(wrapper);

      expect(isOpen(wrapper)).toBe(true);
      expect(popoverHost.querySelector(`[id="${trigger(wrapper).getAttribute("aria-controls")}"]`)).not.toBeNull();
    });
  });

  describe("keys", () => {
    it("cancels a repeated Enter on the trigger, but not the first one", async () => {
      const wrapper = mountMenu();
      await flush();

      expect(press(trigger(wrapper), "Enter").defaultPrevented).toBe(false);
      expect(press(trigger(wrapper), "Enter", { repeat: true }).defaultPrevented).toBe(true);
    });

    it("cancels a repeated Enter in the list, but not the first one", async () => {
      const wrapper = mountMenu();
      await open(wrapper);

      expect(press(item("edit"), "Enter").defaultPrevented).toBe(false);
      expect(press(item("edit"), "Enter", { repeat: true }).defaultPrevented).toBe(true);
    });

    it("closes on Escape, returns focus and keeps the key from the page", async () => {
      const onPageKeydown = vi.fn();
      const wrapper = mountMenu();
      await open(wrapper);
      document.body.addEventListener("keydown", onPageKeydown);

      press(item("edit"), "Escape");
      await flush();
      document.body.removeEventListener("keydown", onPageKeydown);

      expect(isOpen(wrapper)).toBe(false);
      expect(document.activeElement).toBe(trigger(wrapper));
      expect(onPageKeydown).not.toHaveBeenCalled();
    });

    it("keeps the repeats of a held Escape from the page after closing, but not a new press", async () => {
      const onPageKeydown = vi.fn();
      const wrapper = mountMenu();
      await open(wrapper);
      press(item("edit"), "Escape");
      await flush();
      window.addEventListener("keydown", onPageKeydown);

      press(trigger(wrapper), "Escape", { repeat: true });
      const heldCalls = onPageKeydown.mock.calls.length;
      press(trigger(wrapper), "Escape");
      window.removeEventListener("keydown", onPageKeydown);

      expect(heldCalls).toBe(0);
      expect(onPageKeydown).toHaveBeenCalledOnce();
    });

    it("ignores a held Escape", async () => {
      const wrapper = mountMenu();
      await open(wrapper);

      press(item("edit"), "Escape", { repeat: true });
      await flush();

      expect(isOpen(wrapper)).toBe(true);
    });

    it.each([false, true])(
      "closes on Tab from the trigger's place, not cancelling the key (Shift: %s)",
      async (shiftKey) => {
        const wrapper = mountMenu();
        await open(wrapper);

        const event = press(item("edit"), "Tab", { shiftKey });

        // At once: the browser moves on from the element focused when the handlers end.
        expect(document.activeElement).toBe(trigger(wrapper));
        expect(event.defaultPrevented).toBe(false);

        await flush();

        expect(isOpen(wrapper)).toBe(false);
      },
    );
  });

  it("renders nothing while every item is behind a false `v-if`, and appears with the first one", async () => {
    const isAllowed = ref(false);
    const wrapper = mountMenu('<VcMenuItem v-if="isAllowed">Edit</VcMenuItem>', "", () => ({ isAllowed }));

    expect(wrapper.findComponent(VcButton).exists()).toBe(false);

    isAllowed.value = true;
    await nextTick();

    expect(wrapper.findComponent(VcButton).exists()).toBe(true);
  });

  describe("dev warnings", () => {
    it("warns once about a trigger without `triggerProps`", async () => {
      const wrapper = mountMenu(
        `<template #trigger><button type="button">Manage</button></template><template #default>${ITEMS}</template>`,
      );

      await open(wrapper);
      await open(wrapper);
      await open(wrapper);

      expect(warn.mock.calls).toEqual([[expect.stringContaining("triggerProps")]]);
    });

    it("warns once about content without a menu item", async () => {
      const wrapper = mountMenu("<p>Nothing to do</p>");

      await open(wrapper);
      await open(wrapper);
      await open(wrapper);

      expect(warn.mock.calls).toEqual([[expect.stringContaining("VcMenuItem")]]);
    });

    it("warns once about a button that is not a menu item", async () => {
      const loggerWarn = vi.spyOn(Logger, "warn").mockImplementation(() => undefined);
      onTestFinished(() => loggerWarn.mockRestore());
      const wrapper = mountMenu(`${ITEMS}<button type="button">Compare</button>`);

      await open(wrapper);
      await open(wrapper);
      await open(wrapper);

      expect(loggerWarn.mock.calls).toEqual([[expect.stringContaining("is not a menu item")]]);
    });

    it("warns once about a custom trigger without a name", async () => {
      const wrapper = mountMenu(
        `<template #trigger="{ triggerProps }"><button type="button" v-bind="triggerProps"><i /></button></template><template #default>${ITEMS}</template>`,
      );

      await open(wrapper);
      await open(wrapper);
      await open(wrapper);

      expect(warn.mock.calls).toEqual([[expect.stringContaining("has no name")]]);
    });

    it.each([
      ["text", "", "Manage"],
      ["aria-label", 'aria-label="Manage"', "<i />"],
      ["aria-labelledby", 'aria-labelledby="heading"', "<i />"],
      ["title", 'title="Manage"', "<i />"],
      ["an image's alt", "", '<img alt="Manage" />'],
      ["a named icon", "", '<svg role="img" aria-label="Manage" />'],
    ])("takes %s as the trigger's name", async (_name, attrs, content) => {
      const wrapper = mountMenu(
        `<template #trigger="{ triggerProps }"><button type="button" v-bind="triggerProps" ${attrs}>${content}</button></template><template #default>${ITEMS}</template>`,
      );

      await open(wrapper);

      expect(warn).not.toHaveBeenCalled();
    });

    it("is silent when both are right", async () => {
      const wrapper = mountMenu(`${CUSTOM_TRIGGER}<template #default>${ITEMS}</template>`);

      await open(wrapper);

      expect(warn).not.toHaveBeenCalled();
    });
  });
});
