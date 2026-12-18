import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FOCUS_ZONE_ATTRIBUTE, FOCUS_ZONE_FADE_MS, FOCUS_ZONE_HOLD_MS, showFocusZone } from "./focus-zone";
import type { Mock } from "vitest";

function mockReducedMotion(matches: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({ matches: matches && query === "(prefers-reduced-motion: reduce)" })),
  );
}

function createTarget(): HTMLElement {
  const target = document.createElement("section");
  target.innerHTML = '<p>Text</p><button type="button">First</button><input />';
  target.scrollIntoView = vi.fn();
  document.body.appendChild(target);
  return target;
}

type FakeAnimationType = EventTarget & { cancel: Mock };

// jsdom has no Web Animations: each zone gets a fake animation the test finishes itself.
function mockAnimate() {
  const animations: FakeAnimationType[] = [];
  const animate = vi.fn(() => {
    const animation = Object.assign(new EventTarget(), { cancel: vi.fn() });
    animations.push(animation);
    return animation;
  });
  Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true });

  return { animate, animations };
}

function finish(animation: FakeAnimationType | undefined) {
  animation?.dispatchEvent(new Event("finish"));
}

describe("showFocusZone", () => {
  let animate: Mock;
  let animations: FakeAnimationType[];

  beforeEach(() => {
    mockReducedMotion(false);
    ({ animate, animations } = mockAnimate());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(HTMLElement.prototype, "animate");
    document.body.innerHTML = "";
    document.documentElement.removeAttribute("style");
  });

  it("scrolls the target smoothly to the middle of the screen", () => {
    const target = createTarget();

    showFocusZone(target);

    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "center" });
  });

  it("scrolls a target taller than the screen to its top", () => {
    const target = createTarget();
    Object.defineProperty(target, "offsetHeight", { value: globalThis.innerHeight + 1 });

    showFocusZone(target);

    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
  });

  it("scrolls a target taller than the space below the sticky header to its top", () => {
    document.documentElement.style.scrollPaddingTop = "100px";
    const target = createTarget();
    Object.defineProperty(target, "offsetHeight", { value: globalThis.innerHeight - 50 });

    showFocusZone(target);

    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
  });

  it("jumps without smooth scrolling under reduced motion", () => {
    mockReducedMotion(true);
    const target = createTarget();

    showFocusZone(target);

    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: "auto", block: "center" });
  });

  it("focuses the first focusable element inside the target by default", () => {
    const target = createTarget();

    showFocusZone(target);

    expect(document.activeElement).toBe(target.querySelector("button"));
  });

  it("focuses the given element instead", () => {
    const target = createTarget();
    const input = target.querySelector("input")!;

    showFocusZone(target, { focusElement: input });

    expect(document.activeElement).toBe(input);
  });

  it("shows the zone, fades it out after the hold and removes it when the fade finishes", () => {
    const target = createTarget();

    showFocusZone(target);

    expect(target.hasAttribute(FOCUS_ZONE_ATTRIBUTE)).toBe(true);
    expect(animate).toHaveBeenCalledWith(
      { opacity: [1, 0] },
      { pseudoElement: "::before", delay: FOCUS_ZONE_HOLD_MS, duration: FOCUS_ZONE_FADE_MS, easing: "ease-in" },
    );

    finish(animations[0]);
    expect(target.hasAttribute(FOCUS_ZONE_ATTRIBUTE)).toBe(false);
  });

  it("places the zone from the target's border edge and clears the offsets with it", () => {
    const target = createTarget();
    target.style.borderWidth = "1px 2px 3px 4px";
    target.style.borderStyle = "solid";

    showFocusZone(target);

    expect(target.style.getPropertyValue("--focus-zone-border-top")).toBe("1px");
    expect(target.style.getPropertyValue("--focus-zone-border-left")).toBe("4px");

    finish(animations[0]);
    expect(target.style.getPropertyValue("--focus-zone-border-top")).toBe("");
  });

  it("drops the zone right after the hold under reduced motion", () => {
    mockReducedMotion(true);
    const target = createTarget();

    showFocusZone(target);

    expect(animate).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ delay: FOCUS_ZONE_HOLD_MS, duration: 0 }),
    );
  });

  it("restarts the zone when called again on the same target", () => {
    const target = createTarget();

    showFocusZone(target);
    showFocusZone(target);

    expect(animations[0]?.cancel).toHaveBeenCalled();
    expect(animations[1]?.cancel).not.toHaveBeenCalled();
    expect(target.hasAttribute(FOCUS_ZONE_ATTRIBUTE)).toBe(true);

    finish(animations[1]);
    expect(target.hasAttribute(FOCUS_ZONE_ATTRIBUTE)).toBe(false);
  });
});
