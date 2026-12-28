import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, nextTick } from "vue";
import { BREAKPOINTS } from "@/ui-kit/constants";
import type { EffectScope } from "vue";

const MIN_WIDTH = /\(min-width:\s*([\d.]+)px\)/;
const MAX_WIDTH = /\(max-width:\s*([\d.]+)px\)/;

let width = 1280;
const lists = new Set<{ media: string; listeners: Set<EventListener> }>();

function matches(query: string): boolean {
  const minWidth = MIN_WIDTH.exec(query);
  const maxWidth = MAX_WIDTH.exec(query);
  return (!minWidth || width >= Number(minWidth[1])) && (!maxWidth || width <= Number(maxWidth[1]));
}

function createMediaQueryList(query: string): MediaQueryList {
  const entry = { media: query, listeners: new Set<EventListener>() };
  lists.add(entry);

  return {
    media: query,
    get matches() {
      return matches(query);
    },
    addEventListener: (_type: string, listener: EventListener) => entry.listeners.add(listener),
    removeEventListener: (_type: string, listener: EventListener) => entry.listeners.delete(listener),
  } as unknown as MediaQueryList;
}

function resizeTo(value: number): void {
  width = value;
  lists.forEach(({ media, listeners }) => {
    listeners.forEach((listener) => listener({ matches: matches(media), media } as unknown as Event));
  });
}

describe("useBreakpoints", () => {
  let scope: EffectScope;
  let useBreakpoints: typeof import("./useBreakpoints").useBreakpoints;

  function runInScope<T>(fn: () => T): T {
    const result = scope.run(fn);

    if (result === undefined) {
      throw new Error("The effect scope is not active");
    }

    return result;
  }

  beforeEach(async () => {
    // The print state and the saved screen answers are module-wide: every test starts from a fresh module.
    vi.resetModules();
    ({ useBreakpoints } = await import("./useBreakpoints"));
    vi.useFakeTimers();
    width = 1280;
    lists.clear();
    // jsdom has no matchMedia
    window.matchMedia = vi.fn(createMediaQueryList);
    scope = effectScope();
  });

  afterEach(() => {
    window.dispatchEvent(new Event("afterprint"));
    vi.runAllTimers();
    scope.stop();
    vi.useRealTimers();
    Reflect.deleteProperty(window, "matchMedia");
  });

  it("follows the window width on screen", async () => {
    const isMobile = runInScope(() => useBreakpoints(BREAKPOINTS).smaller("lg"));
    expect(isMobile.value).toBe(false);

    resizeTo(700);
    await nextTick();

    expect(isMobile.value).toBe(true);
  });

  it("keeps the screen layout while printing at the paper's width", async () => {
    const breakpoints = runInScope(() => useBreakpoints(BREAKPOINTS));
    const isMobile = runInScope(() => breakpoints.smaller("lg"));

    window.dispatchEvent(new Event("beforeprint"));
    resizeTo(720);
    await nextTick();

    expect(isMobile.value).toBe(false);
    expect(breakpoints.isSmaller("lg")).toBe(false);
  });

  it("follows the width again after printing", async () => {
    const isMobile = runInScope(() => useBreakpoints(BREAKPOINTS).smaller("lg"));

    window.dispatchEvent(new Event("beforeprint"));
    resizeTo(720);
    window.dispatchEvent(new Event("afterprint"));
    vi.runAllTimers();
    resizeTo(700);
    await nextTick();

    expect(isMobile.value).toBe(true);
  });

  it("takes the width the window was resized to while printing", async () => {
    const isMobile = runInScope(() => useBreakpoints(BREAKPOINTS).smaller("lg"));

    window.dispatchEvent(new Event("beforeprint"));
    resizeTo(800);
    window.dispatchEvent(new Event("afterprint"));
    vi.runAllTimers();
    await nextTick();

    expect(isMobile.value).toBe(true);
  });

  it("returns to the screen answer for a query first asked while printing", async () => {
    window.dispatchEvent(new Event("beforeprint"));
    resizeTo(720);
    const isNarrow = runInScope(() => useBreakpoints(BREAKPOINTS).smaller("lg"));
    expect(isNarrow.value).toBe(true);

    window.dispatchEvent(new Event("afterprint"));
    resizeTo(1280);
    vi.runAllTimers();
    await nextTick();

    expect(isNarrow.value).toBe(false);
  });

  it("ignores the paper's answer that arrives right after printing", async () => {
    const isMobile = runInScope(() => useBreakpoints(BREAKPOINTS).smaller("lg"));

    window.dispatchEvent(new Event("beforeprint"));
    resizeTo(720);
    window.dispatchEvent(new Event("afterprint"));
    resizeTo(720);
    await nextTick();

    expect(isMobile.value).toBe(false);
  });

  it("uses the current screen answer for a query asked again while printing", async () => {
    const firstScope = effectScope();
    firstScope.run(() => useBreakpoints(BREAKPOINTS).smaller("lg").value);
    firstScope.stop();

    width = 700;
    window.dispatchEvent(new Event("beforeprint"));
    resizeTo(720);
    const isMobile = runInScope(() => useBreakpoints(BREAKPOINTS).smaller("lg"));
    await nextTick();

    expect(isMobile.value).toBe(true);
  });
});
