// eslint-disable-next-line no-restricted-imports -- the one wrapper every other file imports instead
import { useBreakpoints as useVueUseBreakpoints } from "@vueuse/core";
import type { Breakpoints, UseBreakpointsOptions } from "@vueuse/core";

let isPrinting = false;
let isPrintListenerAdded = false;
// The last screen answer per query, for a query a component first asks while the page is printing.
const screenMatches = new Map<string, boolean>();
// The listeners that missed a change while printing: the window may have been resized by the time it ends.
const missedListeners = new Map<EventListener, MediaQueryList>();

function addPrintListeners(win: Window): void {
  if (isPrintListenerAdded) {
    return;
  }
  isPrintListenerAdded = true;

  win.addEventListener("beforeprint", () => {
    // A query nobody listens to any more kept its answer from when it was last read; the page is still laid out
    // at screen width here, so refresh it before the print layout starts.
    screenMatches.forEach((_, media) => screenMatches.set(media, win.matchMedia(media).matches));
    isPrinting = true;
  });
  // The browser may still send change events with the paper's answer right after `afterprint`.
  win.addEventListener("afterprint", () => {
    win.setTimeout(() => {
      isPrinting = false;

      const missed = [...missedListeners];
      missedListeners.clear();
      missed.forEach(([listener, { matches, media }]) => {
        listener(Object.assign(new Event("change"), { matches, media }));
      });
    });
  });
}

function readMatches(mediaQueryList: MediaQueryList): boolean {
  const { media } = mediaQueryList;

  if (isPrinting && screenMatches.has(media)) {
    return screenMatches.get(media) === true;
  }

  const matches = mediaQueryList.matches;

  if (!isPrinting) {
    screenMatches.set(media, matches);
  }

  return matches;
}

function createPrintStableMediaQueryList(mediaQueryList: MediaQueryList): MediaQueryList {
  const wrappedListeners = new WeakMap<EventListenerOrEventListenerObject, EventListener>();

  function wrap(listener: EventListenerOrEventListenerObject): EventListener {
    const existing = wrappedListeners.get(listener);

    if (existing) {
      return existing;
    }

    const wrapped: EventListener = (event) => {
      // A query first asked while printing has no screen answer to keep, so it takes every event.
      if (isPrinting && screenMatches.has(mediaQueryList.media)) {
        missedListeners.set(wrapped, mediaQueryList);
        return;
      }
      readMatches(mediaQueryList);

      if (typeof listener === "function") {
        listener(event);
      } else {
        listener.handleEvent(event);
      }
    };
    wrappedListeners.set(listener, wrapped);

    return wrapped;
  }

  return Object.create(mediaQueryList, {
    matches: {
      get: () => readMatches(mediaQueryList),
    },
    media: { value: mediaQueryList.media },
    addEventListener: {
      value(type: string, listener: EventListenerOrEventListenerObject | null, options?: AddEventListenerOptions) {
        if (listener) {
          mediaQueryList.addEventListener(type, wrap(listener), options);
        }
      },
    },
    removeEventListener: {
      value(type: string, listener: EventListenerOrEventListenerObject | null, options?: EventListenerOptions) {
        if (listener) {
          const wrapped = wrap(listener);
          missedListeners.delete(wrapped);
          mediaQueryList.removeEventListener(type, wrapped, options);
        }
      },
    },
  }) as MediaQueryList;
}

function createPrintStableWindow(win: Window): Window {
  if (typeof win.matchMedia !== "function") {
    return win;
  }

  addPrintListeners(win);

  return Object.create(win, {
    matchMedia: {
      value: (query: string) => createPrintStableMediaQueryList(win.matchMedia(query)),
    },
  }) as Window;
}

/**
 * VueUse `useBreakpoints` that keeps the screen answer while the page is printed. Browsers lay a printed page out at
 * the paper's width, so without it every width query flips to the mobile layout between `beforeprint` and
 * `afterprint` and the page prints its mobile variant.
 */
export function useBreakpoints<K extends string>(
  breakpoints: Breakpoints<K>,
  options: UseBreakpointsOptions = {},
): ReturnType<typeof useVueUseBreakpoints<K>> {
  const win = options.window ?? (typeof window === "undefined" ? undefined : window);

  return useVueUseBreakpoints(breakpoints, {
    ...options,
    window: win ? createPrintStableWindow(win) : undefined,
  });
}
