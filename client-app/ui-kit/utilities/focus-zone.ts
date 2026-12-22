import { findFirstFocusableElement } from "./focus";

// An attribute, not a class: Vue rewrites `className` whenever the target's own class binding changes.
export const FOCUS_ZONE_ATTRIBUTE = "data-vc-focus-zone";

export const FOCUS_ZONE_HOLD_MS = 2000;
export const FOCUS_ZONE_FADE_MS = 600;

const BORDER_SIDES = ["top", "right", "bottom", "left"] as const;

const zoneAnimations = new WeakMap<HTMLElement, Animation>();

export interface IShowFocusZoneOptions {
  /** The element that takes keyboard focus. Defaults to the first focusable element inside the target. */
  focusElement?: HTMLElement | null;
}

function prefersReducedMotion(): boolean {
  return globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function fitsScreen(element: HTMLElement): boolean {
  const scrollPaddingTop = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  return element.offsetHeight <= globalThis.innerHeight - scrollPaddingTop;
}

/**
 * Scrolls to `element`, focuses it and briefly highlights it. A repeat call restarts the highlight.
 *
 * The highlight is the element's `::before`, 0.75rem outside it: the element must not have its own `::before`,
 * and nothing within 0.75rem may clip overflow. While it shows, the element gets `isolation: isolate` and,
 * if static, `position: relative`.
 */
export function showFocusZone(element: HTMLElement, options: IShowFocusZoneOptions = {}): void {
  const isReducedMotion = prefersReducedMotion();

  element.scrollIntoView({
    behavior: isReducedMotion ? "auto" : "smooth",
    block: fitsScreen(element) ? "center" : "start",
  });

  const focusElement = options.focusElement ?? findFirstFocusableElement(element, {});
  focusElement?.focus({ preventScroll: true });

  // The zone is positioned from the padding edge; the target's border widths move it to the border edge.
  const style = getComputedStyle(element);
  BORDER_SIDES.forEach((side) =>
    element.style.setProperty(`--focus-zone-border-${side}`, style.getPropertyValue(`border-${side}-width`)),
  );

  zoneAnimations.get(element)?.cancel();
  element.setAttribute(FOCUS_ZONE_ATTRIBUTE, "");

  const animation = element.animate(
    { opacity: [1, 0] },
    {
      pseudoElement: "::before",
      delay: FOCUS_ZONE_HOLD_MS,
      duration: isReducedMotion ? 0 : FOCUS_ZONE_FADE_MS,
      easing: "ease-in",
    },
  );
  zoneAnimations.set(element, animation);

  animation.addEventListener("finish", () => {
    element.removeAttribute(FOCUS_ZONE_ATTRIBUTE);
    BORDER_SIDES.forEach((side) => element.style.removeProperty(`--focus-zone-border-${side}`));
    zoneAnimations.delete(element);
  });
}
