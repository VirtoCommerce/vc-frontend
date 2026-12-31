import { afterEach, describe, expect, it, vi } from "vitest";
import {
  classifyShellFocusOut,
  findFirstFocusableElement,
  focusFirstElement,
  isElementShown,
  shellFocusEntered,
  watchFocusLeavingOwnPopover,
} from "./focus";

// A shell whose calendar is teleported out of its subtree, plus an unrelated popover it does not own.
function buildDom(): void {
  document.body.innerHTML = `
    <fieldset id="shell">
      <input id="field" />
      <button id="trigger" aria-controls="own-popover"></button>
    </fieldset>
    <div id="own-popover" class="vc-popover__body"><div id="cell" tabindex="-1"></div></div>
    <div id="alien-popover" class="vc-popover__body"><div id="alien-cell" tabindex="-1"></div></div>
    <button id="outside"></button>
  `;
}

function el(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`no #${id}`);
  }
  return element;
}

// currentTarget only exists during dispatch, so every case goes through a real listener on the shell.
function onShell<T>(type: "focusin" | "focusout", read: (event: FocusEvent) => T, from: string, to: string | null): T {
  const shell = el("shell");
  let result: T | undefined;
  const listener = (event: Event): void => {
    result = read(event as FocusEvent);
  };
  shell.addEventListener(type, listener);
  el(from).dispatchEvent(new FocusEvent(type, { bubbles: true, relatedTarget: to ? el(to) : null }));
  shell.removeEventListener(type, listener);
  return result as T;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("isElementShown", () => {
  function withCheckVisibility(checkVisibility: Element["checkVisibility"] | undefined): HTMLElement {
    const element = document.createElement("div");
    Object.defineProperty(element, "checkVisibility", { value: checkVisibility });
    return element;
  }

  it("is true when the browser reports the element as rendered", () => {
    const checkVisibility = vi.fn().mockReturnValue(true);

    expect(isElementShown(withCheckVisibility(checkVisibility))).toBe(true);
    expect(checkVisibility).toHaveBeenCalledWith({ visibilityProperty: true });
  });

  it("is false when the browser reports the element as not rendered", () => {
    const checkVisibility = vi.fn().mockReturnValue(false);

    expect(isElementShown(withCheckVisibility(checkVisibility))).toBe(false);
    expect(checkVisibility).toHaveBeenCalledWith({ visibilityProperty: true });
  });

  it("is true where the browser cannot tell", () => {
    expect(isElementShown(withCheckVisibility(undefined))).toBe(true);
  });
});

describe("findFirstFocusableElement", () => {
  function firstFocusableId(): string | undefined {
    return findFirstFocusableElement(el("dialog"), {})?.id;
  }

  it("takes the first focusable element in DOM order", () => {
    document.body.innerHTML = `
      <div id="dialog"><p id="text"></p><button id="delete"></button><button id="cancel"></button></div>
    `;

    expect(firstFocusableId()).toBe("delete");
  });

  it("passes over an element marked data-skip-autofocus", () => {
    document.body.innerHTML = `
      <div id="dialog"><button id="close" data-skip-autofocus></button><button id="delete"></button></div>
    `;

    expect(firstFocusableId()).toBe("delete");
  });

  // VcPopover asks it where to return the focus inside its trigger; a dialog's opening rule has no say there.
  it("keeps to DOM order when a later element is marked data-autofocus", () => {
    document.body.innerHTML = `
      <div id="dialog"><button id="delete"></button><button id="cancel" data-autofocus></button></div>
    `;

    expect(firstFocusableId()).toBe("delete");
  });

  it("keeps a control the Tab order skips", () => {
    document.body.innerHTML = `
      <div id="dialog"><button id="label" tabindex="-1"></button><button id="switch"></button></div>
    `;

    expect(firstFocusableId()).toBe("label");
  });
});

describe("focusFirstElement", () => {
  function focusedId(options: Parameters<typeof focusFirstElement>[1] = {}): string | undefined {
    focusFirstElement(el("dialog"), options);
    return document.activeElement?.id;
  }

  it("focuses the first focusable element in DOM order", () => {
    document.body.innerHTML = `
      <div id="dialog"><p id="text"></p><button id="delete"></button><button id="cancel"></button></div>
    `;

    expect(focusedId()).toBe("delete");
  });

  it("prefers the element marked data-autofocus to an earlier one", () => {
    document.body.innerHTML = `
      <div id="dialog"><button id="delete"></button><button id="cancel" data-autofocus></button></div>
    `;

    expect(focusedId()).toBe("cancel");
  });

  it("takes the first focusable element inside a marked wrapper", () => {
    document.body.innerHTML = `
      <div id="dialog">
        <button id="delete"></button>
        <div data-autofocus><span></span><input id="name" /></div>
      </div>
    `;

    expect(focusedId()).toBe("name");
  });

  it("falls back to DOM order when the marked element is disabled", () => {
    document.body.innerHTML = `
      <div id="dialog"><button id="delete"></button><button id="cancel" data-autofocus disabled></button></div>
    `;

    expect(focusedId()).toBe("delete");
  });

  // jsdom has no layout: a hidden input stands in for a `display: none` control.
  it("falls back to DOM order when the marked element does not take the focus", () => {
    document.body.innerHTML = `
      <div id="dialog"><button id="delete"></button><input id="token" type="hidden" data-autofocus /></div>
    `;

    expect(focusFirstElement(el("dialog"), {})).toBe(true);
    expect(document.activeElement?.id).toBe("delete");
  });

  it("moves on inside a marked wrapper when its first control does not take the focus", () => {
    document.body.innerHTML = `
      <div id="dialog">
        <button id="delete"></button>
        <label data-autofocus><input id="radio" type="hidden" /><button id="tab"></button></label>
      </div>
    `;

    expect(focusedId()).toBe("tab");
  });

  it("passes over a first focusable element that does not take the focus", () => {
    document.body.innerHTML = `
      <div id="dialog"><input id="radio" type="hidden" /><button id="delete"></button></div>
    `;

    expect(focusedId()).toBe("delete");
  });

  it("passes over a control the Tab order skips", () => {
    document.body.innerHTML = `
      <div id="dialog"><button id="label" tabindex="-1"></button><button id="switch"></button></div>
    `;

    expect(focusedId()).toBe("switch");
  });

  it("opens a marked roving group on its tab stop", () => {
    document.body.innerHTML = `
      <div id="dialog">
        <button id="delete"></button>
        <div role="radiogroup" data-autofocus>
          <button id="private" role="radio" tabindex="-1"></button>
          <button id="organization" role="radio" tabindex="0"></button>
        </div>
      </div>
    `;

    expect(focusedId()).toBe("organization");
  });

  it("keeps an extendSelector match the Tab order skips", () => {
    document.body.innerHTML = `
      <div id="dialog"><div id="select" class="select" tabindex="-1"><input id="search" /></div></div>
    `;

    expect(focusedId({ extendSelector: ".select" })).toBe("select");
  });

  it("skips the control inside a marked wrapper when it matches ignoreSelector", () => {
    document.body.innerHTML = `
      <div id="dialog">
        <button id="delete"></button>
        <div class="select" data-autofocus><input id="search" /></div>
      </div>
    `;

    expect(focusedId({ ignoreSelector: ".select input" })).toBe("delete");
  });

  it("passes over a candidate matching ignoreSelector", () => {
    document.body.innerHTML = `
      <div id="dialog"><div class="select"><input id="search" /></div><button id="delete"></button></div>
    `;

    expect(focusedId({ extendSelector: ".select", ignoreSelector: ".select input" })).toBe("delete");
  });

  it("counts an extendSelector match inside a marked wrapper", () => {
    document.body.innerHTML = `
      <div id="dialog">
        <button id="delete"></button>
        <div data-autofocus><div id="menu" class="menu" tabindex="-1"></div></div>
      </div>
    `;

    expect(focusedId({ extendSelector: ".menu" })).toBe("menu");
  });

  it("takes a later marker when an earlier one is bound to false", () => {
    document.body.innerHTML = `
      <div id="dialog">
        <button id="delete"></button>
        <button id="close" data-autofocus="false"></button>
        <button id="cancel" data-autofocus></button>
      </div>
    `;

    expect(focusedId()).toBe("cancel");
  });

  it("reports whether anything took the focus", () => {
    document.body.innerHTML = `<div id="dialog"><p id="text"></p></div>`;

    expect(focusFirstElement(el("dialog"), {})).toBe(false);
  });

  it("reports false when the only candidate does not take the focus", () => {
    document.body.innerHTML = `<div id="dialog"><input id="token" type="hidden" /></div>`;

    expect(focusFirstElement(el("dialog"), {})).toBe(false);
  });

  it("never focuses a control it passes over", () => {
    document.body.innerHTML = `
      <div id="dialog"><button id="close" data-skip-autofocus></button><div class="select"><input id="search" /></div></div>
    `;

    expect(focusFirstElement(el("dialog"), { ignoreSelector: ".select input" })).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });

  it("does nothing when the container selector resolves to a non-HTML element", () => {
    document.body.innerHTML = `<svg id="icon"><g id="part" tabindex="0" data-autofocus></g></svg>`;

    expect(focusFirstElement("#icon", {})).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });
});

describe("classifyShellFocusOut", () => {
  it("reports a move between the shell's own controls as internal", () => {
    buildDom();
    expect(onShell("focusout", classifyShellFocusOut, "field", "trigger")).toBe("internal");
  });

  it("reports the shell's own popover, matched by aria-controls, as own-popover", () => {
    buildDom();
    expect(onShell("focusout", classifyShellFocusOut, "field", "cell")).toBe("own-popover");
  });

  it("reports another component's popover as a departure", () => {
    buildDom();
    expect(onShell("focusout", classifyShellFocusOut, "field", "alien-cell")).toBe("left");
  });

  it("reports focus lost to nothing as a departure", () => {
    buildDom();
    expect(onShell("focusout", classifyShellFocusOut, "field", null)).toBe("left");
  });
});

describe("shellFocusEntered", () => {
  it("is true when focus arrives from outside", () => {
    buildDom();
    expect(onShell("focusin", shellFocusEntered, "field", "outside")).toBe(true);
  });

  it("is false when focus only moves between the shell's own controls", () => {
    buildDom();
    expect(onShell("focusin", shellFocusEntered, "trigger", "field")).toBe(false);
  });

  it("is false on the return trip from the shell's own popover", () => {
    buildDom();
    expect(onShell("focusin", shellFocusEntered, "field", "cell")).toBe(false);
  });
});

describe("watchFocusLeavingOwnPopover", () => {
  function arm(): { onLeft: ReturnType<typeof vi.fn>; stop: () => void } {
    buildDom();
    const onLeft = vi.fn();
    const stop = onShell("focusout", (event) => watchFocusLeavingOwnPopover(event, onLeft), "field", "cell");
    return { onLeft, stop };
  }

  it("emits one blur when focus leaves the popover for the outside", () => {
    const { onLeft, stop } = arm();

    el("cell").dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: el("outside") }));

    expect(onLeft).toHaveBeenCalledTimes(1);
    expect(onLeft.mock.calls[0][0]).toBeInstanceOf(FocusEvent);
    expect(onLeft.mock.calls[0][0].relatedTarget).toBe(el("outside"));
    stop();
  });

  // A click on non-focusable chrome loses focus to nothing while the PAGE keeps it — a real departure.
  // jsdom reports document.hasFocus() false for every document, so the browser's answer is stubbed in.
  it("emits a blur when focus is lost to nothing inside a focused page", () => {
    const { onLeft, stop } = arm();
    const hasFocus = vi.spyOn(document, "hasFocus").mockReturnValue(true);

    el("cell").dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: null }));

    expect(onLeft).toHaveBeenCalledTimes(1);
    hasFocus.mockRestore();
    stop();
  });

  // Alt-Tab fires focusout with a null relatedTarget while focus stays put; reporting it would lie AND
  // burn the one-shot watch, so the real departure afterwards is what matters.
  it("stays quiet on a window switch and still reports the real departure afterwards", () => {
    const { onLeft, stop } = arm();
    const hasFocus = vi.spyOn(document, "hasFocus").mockReturnValue(false);

    el("cell").dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: null }));
    expect(onLeft).not.toHaveBeenCalled();

    hasFocus.mockReturnValue(true);
    el("cell").dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: el("outside") }));
    expect(onLeft).toHaveBeenCalledTimes(1);

    hasFocus.mockRestore();
    stop();
  });

  // Non-teleported split: the shell's own focusout listener already sees the departure bubble past.
  it("stands down when the popover renders inside the shell", () => {
    buildDom();
    el("shell").appendChild(el("own-popover"));
    const onLeft = vi.fn();
    const stop = onShell("focusout", (event) => watchFocusLeavingOwnPopover(event, onLeft), "field", "cell");

    el("cell").dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: el("outside") }));

    expect(onLeft).not.toHaveBeenCalled();
    stop();
  });

  it("stays quiet while focus moves inside the popover", () => {
    const { onLeft, stop } = arm();

    el("cell").dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: el("own-popover") }));
    expect(onLeft).not.toHaveBeenCalled();

    // Still armed: the real departure afterwards must be reported.
    el("cell").dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: el("outside") }));
    expect(onLeft).toHaveBeenCalledTimes(1);
    stop();
  });

  it("stays quiet when focus returns into the shell", () => {
    const { onLeft, stop } = arm();

    el("cell").dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: el("field") }));

    expect(onLeft).not.toHaveBeenCalled();
    stop();
  });

  it("reports the departure exactly once", () => {
    const { onLeft, stop } = arm();

    el("cell").dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: el("outside") }));
    el("cell").dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: el("outside") }));

    expect(onLeft).toHaveBeenCalledTimes(1);
    stop();
  });

  it("goes quiet after stop()", () => {
    const { onLeft, stop } = arm();

    stop();
    el("cell").dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: el("outside") }));

    expect(onLeft).not.toHaveBeenCalled();
  });

  it("ignores focusout from a popover the shell does not own", () => {
    const { onLeft, stop } = arm();

    el("alien-cell").dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: el("outside") }));

    expect(onLeft).not.toHaveBeenCalled();
    stop();
  });
});
