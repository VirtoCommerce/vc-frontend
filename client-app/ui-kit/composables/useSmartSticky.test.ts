import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import { Logger } from "@/ui-kit/utilities/logger";
import { useSmartSticky } from "./useSmartSticky";

enableAutoUnmount(afterEach);

const PAGE_TOP = 300;

let scrollY = 0;
let stickyHeight = 100;
let containerHeight = 2000;

function rectOf(element: HTMLElement): DOMRect {
  const height = element.dataset.testId === "sticky" ? stickyHeight : containerHeight;
  const top = PAGE_TOP - scrollY;

  return { x: 0, y: top, top, left: 0, right: 0, bottom: top + height, width: 0, height, toJSON: () => ({}) };
}

type OffsetVarsType = Pick<Parameters<typeof useSmartSticky>[0], "topOffsetVar" | "bottomOffsetVar">;

function mountSticky(topOffset = "20px", offsetVars: OffsetVarsType = {}) {
  const offset = ref(topOffset);
  let result!: ReturnType<typeof useSmartSticky>;

  const Harness = defineComponent({
    setup() {
      const container = ref<HTMLElement | null>(null);
      const stickyElement = ref<HTMLElement | null>(null);

      result = useSmartSticky({ container, stickyElement, throttleDelay: 0, ...offsetVars });

      return () =>
        h("div", { ref: container, "data-test-id": "container" }, [
          h("div", { ref: stickyElement, "data-test-id": "sticky", style: { "--sticky-offset-top": offset.value } }),
        ]);
    },
  });

  mount(Harness, { attachTo: document.body });

  return { offset, sticky: result };
}

async function scrollTo(y: number) {
  scrollY = y;
  window.dispatchEvent(new Event("scroll"));
  await nextTick();
}

describe("useSmartSticky offsets", () => {
  beforeEach(() => {
    scrollY = 0;
    stickyHeight = 100;
    containerHeight = 2000;
    Object.defineProperty(window, "scrollY", { configurable: true, get: () => scrollY });
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return rectOf(this);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("reads the top offset again on every measure, so it follows an offset that changed while the page lives", async () => {
    const { offset, sticky } = mountSticky("20px");
    await nextTick();

    // 250 + 20 is still above the container's top at 300.
    await scrollTo(250);
    expect(sticky.isStuckTop.value).toBe(false);

    // A header that grew pushes the offset to 80: 251 + 80 is past the container's top, so the element pins.
    offset.value = "80px";
    await nextTick();
    await scrollTo(251);

    expect(sticky.isStuckTop.value).toBe(true);
  });

  it("reads an unset offset as 0, not NaN", async () => {
    // An empty value leaves the sticky element without the variable.
    const { sticky } = mountSticky("");
    await nextTick();

    await scrollTo(290);
    expect(sticky.isStuckTop.value).toBe(false);

    // 310 + 0 is past the container's top at 300; a NaN offset would never pin it.
    await scrollTo(310);
    expect(sticky.isStuckTop.value).toBe(true);
  });

  it("warns in development when an offset option is not a custom property name", () => {
    const warn = vi.spyOn(Logger, "warn").mockImplementation(() => {});

    mountSticky("20px", { topOffsetVar: "sticky-offset-top" });

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"sticky-offset-top"'));
  });

  it("warns once in development when an offset is not a px length", async () => {
    const warn = vi.spyOn(Logger, "warn").mockImplementation(() => {});

    mountSticky("5rem");
    await nextTick();
    await scrollTo(100);
    await scrollTo(200);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"5rem"'));
  });

  it("pins to the top through the offset variable itself", async () => {
    const { sticky } = mountSticky();
    await nextTick();

    expect(sticky.style.value.top).toBe("var(--sticky-offset-top, 0px)");
  });

  it("pins to the bottom through the offset variable itself", async () => {
    // Taller than the window and longer than its container: it rests at the container's bottom.
    stickyHeight = 1000;
    containerHeight = 500;

    const { sticky } = mountSticky();
    await nextTick();

    expect(sticky.style.value.bottom).toBe("var(--sticky-offset-bottom, 0px)");
  });
});
