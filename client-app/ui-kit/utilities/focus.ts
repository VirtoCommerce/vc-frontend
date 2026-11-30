export const FOCUSABLE_SELECTOR =
  'a[href]:not([data-skip-autofocus]), button:not(:disabled):not([data-skip-autofocus]), input:not(:disabled):not([data-skip-autofocus]), textarea:not(:disabled):not([data-skip-autofocus]), select:not(:disabled):not([data-skip-autofocus]), [tabindex]:not([tabindex="-1"]):not([data-skip-autofocus]), [contenteditable="true"]:not([data-skip-autofocus])';

// Vue renders `:data-autofocus="false"` as the attribute with that value, so presence alone is not a marker.
const AUTOFOCUS_SELECTOR = '[data-autofocus]:not([data-autofocus="false"])';

const FOCUSABLE_ELEMENTS = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
  "audio[controls]",
  "video[controls]",
  "summary",
  "iframe",
];

/**
 * Content that can take focus, roughly: the natively focusable elements, `tabindex="-1"` ones included,
 * and any other element with a `tabindex` other than -1. It reads attributes only, so a control in a
 * disabled `<fieldset>` or a `hidden` element still matches. Unlike `FOCUSABLE_SELECTOR` (autofocus
 * candidates), it ignores `data-skip-autofocus`, skips hidden inputs, and adds `area`, `summary`, `iframe`
 * and media controls. `hasNegativeTabindex` drops the matches a negative `tabindex` keeps out of the Tab order.
 */
export const FOCUSABLE_CONTENT_SELECTOR = FOCUSABLE_ELEMENTS.join(", ");

/**
 * Whether the `tabindex` attribute keeps the element out of the Tab order, parsed as HTML parses integers:
 * "-0" reads as 0, and a value with no digits after the sign is ignored. The attribute, not `tabIndex`:
 * that reads -1 for a media control or a contenteditable without one.
 */
export function hasNegativeTabindex(element: Element): boolean {
  const match = /^[\t\n\f\r ]*([+-]?\d+)/.exec(element.getAttribute("tabindex") ?? "");
  return !!match && Number(match[1]) < 0;
}

function crossedFocusBoundary(event: FocusEvent): boolean {
  const other = event.relatedTarget;
  const shell = event.currentTarget as HTMLElement | null;
  return !(other instanceof Node && shell?.contains(other));
}

// Read from the shell's own trigger: the body is teleported out, and containment would match any popover.
function ownPopoverBodyId(event: FocusEvent): string {
  const other = event.relatedTarget;
  const shell = event.currentTarget;
  if (!(other instanceof Element) || !(shell instanceof Element)) {
    return "";
  }
  const bodyId = other.closest(".vc-popover__body")?.id;
  if (!bodyId) {
    return "";
  }
  const owned = [...shell.querySelectorAll("[aria-controls]")].some(
    (trigger) => trigger.getAttribute("aria-controls") === bodyId,
  );
  return owned ? bodyId : "";
}

/** `focusin`: focus entered the whole shell. Coming back from its own popover is not an entry. */
export function shellFocusEntered(event: FocusEvent): boolean {
  return !ownPopoverBodyId(event) && crossedFocusBoundary(event);
}

/**
 * `focusout`: where focus went relative to the shell. "own-popover" is not a departure — but the
 * popover body sits outside the shell's subtree, so no later focusout reports the real one either;
 * hand that event to `watchFocusLeavingOwnPopover`.
 */
export function classifyShellFocusOut(event: FocusEvent): "left" | "own-popover" | "internal" {
  if (ownPopoverBodyId(event)) {
    return "own-popover";
  }
  return crossedFocusBoundary(event) ? "left" : "internal";
}

/**
 * Pays back the blur suppressed by an "own-popover" focusout: reports the one moment focus leaves the
 * popover for anywhere outside the shell. A no-op when the popover renders inside the shell — see
 * below. Returns a stop function; call it before starting another watch and on unmount.
 */
export function watchFocusLeavingOwnPopover(event: FocusEvent, onLeft: (blurEvent: FocusEvent) => void): () => void {
  const noop = (): void => {};
  const shell = event.currentTarget;
  const popover = document.getElementById(ownPopoverBodyId(event));
  if (!(shell instanceof Element) || !popover) {
    return noop;
  }
  // Without teleport the departure bubbles to the shell and is classified "left" there; watching would double it.
  if (shell.contains(popover)) {
    return noop;
  }

  const onDocumentFocusOut = (documentEvent: FocusEvent): void => {
    if (!(documentEvent.target instanceof Node) || !popover.contains(documentEvent.target)) {
      return;
    }
    const next = documentEvent.relatedTarget;
    if (next instanceof Node && popover.contains(next)) {
      return;
    }
    // Alt-Tab, devtools, and a click on non-focusable chrome all fire focusout with a null
    // relatedTarget while focus stays put. Reporting it would emit a false blur AND burn this one-shot
    // watch, so the real departure would go unreported.
    if (next === null && !document.hasFocus()) {
      return;
    }
    document.removeEventListener("focusout", onDocumentFocusOut, true);
    if (next instanceof Node && shell.contains(next)) {
      return;
    }
    onLeft(new FocusEvent("blur", { relatedTarget: next }));
  };

  document.addEventListener("focusout", onDocumentFocusOut, true);
  return () => document.removeEventListener("focusout", onDocumentFocusOut, true);
}

interface IFocusableLookupOptions {
  /** The candidates end before the first element matching it: neither it nor anything after it is picked. */
  ignoreSelector?: string;
  extendSelector?: string;
}

function resolveContainer(container: HTMLElement | string): HTMLElement | null {
  const element = typeof container === "string" ? document.querySelector(container) : container;
  return element instanceof HTMLElement ? element : null;
}

function focusableCandidates(
  scope: HTMLElement,
  { ignoreSelector, extendSelector }: IFocusableLookupOptions,
  includeSelf = false,
): HTMLElement[] {
  const selectors = [FOCUSABLE_SELECTOR, extendSelector].filter(Boolean).join(", ");
  // Not `querySelectorAll(selectors)`: jsdom returns that list grouped by selector, not in DOM order.
  const elements = [...scope.querySelectorAll<HTMLElement>("*")];
  const candidates = (includeSelf ? [scope, ...elements] : elements).filter((element) => element.matches(selectors));
  const ignoredAt = ignoreSelector ? candidates.findIndex((candidate) => candidate.matches(ignoreSelector)) : -1;

  return ignoredAt === -1 ? candidates : candidates.slice(0, ignoredAt);
}

function focusFirstInTabOrder(candidates: HTMLElement[], extendSelector?: string): boolean {
  return candidates.some((candidate) => {
    // `useFocusManagement` names VcSelect's container, which is `tabindex="-1"`, through `extendSelector`.
    const isNamed = !!extendSelector && candidate.matches(extendSelector);

    if (hasNegativeTabindex(candidate) && !isNamed) {
      return false;
    }

    candidate.focus();
    return document.activeElement === candidate;
  });
}

export function findFirstFocusableElement(
  container: HTMLElement | string,
  options: IFocusableLookupOptions,
): HTMLElement | null {
  const element = resolveContainer(container);
  return (element && focusableCandidates(element, options)[0]) ?? null;
}

/**
 * Moves the focus into a container, as a dialog does when it opens. `data-autofocus` on an element inside the
 * container picks that element, or the first focusable one inside it when the marker sits on a wrapper; without the
 * marker, or when nothing there takes the focus, it is the first focusable element in DOM order. The selector reads
 * attributes only, so a match that refuses the focus (a `display: none` control) is passed over for the next one, and
 * so is a control the Tab order skips (a negative `tabindex`, as on the unchecked items of a roving group) unless
 * `extendSelector` names it. `data-autofocus="false"` is not a marker. An element marked `data-skip-autofocus` is never
 * picked. Returns whether the focus landed.
 */
export function focusFirstElement(container: HTMLElement | string, options: IFocusableLookupOptions): boolean {
  const element = resolveContainer(container);

  if (!element) {
    return false;
  }

  const marked = element.querySelector<HTMLElement>(AUTOFOCUS_SELECTOR);
  const { extendSelector } = options;

  return (
    (!!marked && focusFirstInTabOrder(focusableCandidates(marked, options, true), extendSelector)) ||
    focusFirstInTabOrder(focusableCandidates(element, options), extendSelector)
  );
}
