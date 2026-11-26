const ARROW_STEPS = new Map<string, -1 | 1>([
  ["ArrowDown", 1],
  ["ArrowRight", 1],
  ["ArrowUp", -1],
  ["ArrowLeft", -1],
]);

function isModified(event: KeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

/**
 * The step an arrow key takes through a row of items: `1` forward (Down, Right), `-1` back (Up, Left); in RTL (read
 * from `container`) Left and Right swap. `0` for any other key and for any key pressed with Alt, Ctrl, Meta or Shift
 * (left to the browser: Alt+Left goes back in history).
 */
export function getArrowStep(event: KeyboardEvent, container: HTMLElement): -1 | 0 | 1 {
  const step = ARROW_STEPS.get(event.key);

  if (!step || isModified(event)) {
    return 0;
  }

  const isHorizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";

  if (isHorizontal && getComputedStyle(container).direction === "rtl") {
    return step === 1 ? -1 : 1;
  }

  return step;
}

/**
 * The item a radio group's arrow, Home or End key moves to (APG radio group, roving focus): an arrow takes the
 * `getArrowStep` step and wraps at the ends. `undefined` for any other key, for any key pressed with Alt, Ctrl, Meta
 * or Shift (left to the browser) and for a key on an element not in `items`.
 */
export function getRovingFocusTarget(
  event: KeyboardEvent,
  items: HTMLElement[],
  container: HTMLElement,
): HTMLElement | undefined {
  const index = items.indexOf(event.target as HTMLElement);
  let target: HTMLElement | undefined;

  if (index === -1 || isModified(event)) {
    return target;
  }

  const step = getArrowStep(event, container);

  if (step) {
    target = items[(index + step + items.length) % items.length];
  } else if (event.key === "Home") {
    target = items[0];
  } else if (event.key === "End") {
    target = items.at(-1);
  }

  return target;
}
