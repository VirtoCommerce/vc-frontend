import { FOCUSABLE_SELECTOR } from "./focus";

export const FOCUS_ZONE_CLASS = "vc-focus-zone";

// Keep in step with the fade in ui-kit/styles/_focus-zone.scss: it starts after the hold and lasts the fade.
export const FOCUS_ZONE_HOLD_MS = 2000;
export const FOCUS_ZONE_FADE_MS = 600;

const BORDER_SIDES = ["top", "right", "bottom", "left"] as const;

const removalTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

export interface IShowFocusZoneOptions {
  /** The element that takes keyboard focus. Defaults to the first focusable element inside the target. */
  focusElement?: HTMLElement | null;
}

function prefersReducedMotion(): boolean {
  return globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

/**
 * Takes the shopper to `element` ("take me there" links, a failed submit): scrolls it to the middle of the
 * screen, moves keyboard focus into it and draws a zone behind it (`primary-50` fill, `primary-200` ring,
 * 0.75rem outside its border box) that holds for 2 s and fades over 0.6 s, or disappears after 2 s with reduced motion.
 * Calling it again on the same element restarts the zone.
 *
 * The zone is the target's `::before`, so the target must not draw its own `::before`, and neither it nor
 * an ancestor within 0.75rem may clip overflow. Nothing inside the target moves or changes colour.
 */
export function showFocusZone(element: HTMLElement, options: IShowFocusZoneOptions = {}): void {
  const isReducedMotion = prefersReducedMotion();

  element.scrollIntoView({ behavior: isReducedMotion ? "auto" : "smooth", block: "center" });

  const focusElement = options.focusElement ?? element.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
  focusElement?.focus({ preventScroll: true });

  // The zone is positioned from the padding edge; the target's border widths move it to the border edge.
  const style = getComputedStyle(element);
  BORDER_SIDES.forEach((side) =>
    element.style.setProperty(`--focus-zone-border-${side}`, style.getPropertyValue(`border-${side}-width`)),
  );

  clearTimeout(removalTimers.get(element));
  element.classList.remove(FOCUS_ZONE_CLASS);
  // Reading the layout between remove and add restarts the fade on a repeated call.
  void element.offsetWidth;
  element.classList.add(FOCUS_ZONE_CLASS);

  const duration = isReducedMotion ? FOCUS_ZONE_HOLD_MS : FOCUS_ZONE_HOLD_MS + FOCUS_ZONE_FADE_MS;
  removalTimers.set(
    element,
    setTimeout(() => {
      element.classList.remove(FOCUS_ZONE_CLASS);
      BORDER_SIDES.forEach((side) => element.style.removeProperty(`--focus-zone-border-${side}`));
      removalTimers.delete(element);
    }, duration),
  );
}
