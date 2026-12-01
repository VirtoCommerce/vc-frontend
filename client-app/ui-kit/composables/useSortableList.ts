import { nextTick, onScopeDispose, readonly, ref, toValue, watch } from "vue";
import type Sortable from "sortablejs";
import type { MaybeRefOrGetter, Ref } from "vue";

export type SortableOrientationType = "vertical" | "horizontal";

/**
 * An item leaving this list for another one in its group. `index` is absent for a keyboard move — it appends —
 * except when a cancelled grab (Escape or blur) sends the item back to the list it was grabbed in, at the place
 * it left. A list that is disabled, unmounted or refuses the item by then gets no move: the item is dropped
 * where it is.
 */
export type SortableMovePayloadType = {
  id: string;
  from: string;
  to: string;
  index?: number;
};

/** What a sort just did, unlocalized: the consumer owns the wording and the `aria-live` region. */
export type SortableSignalType =
  /** `canChangeList`: the cross-axis arrows move the item to a sibling list (see `listOrder`). */
  | { kind: "grabbed"; id: string; index: number; total: number; canChangeList: boolean }
  /** `edge` reports a move that could not happen: silence leaves a screen-reader user unable to tell why. */
  | { kind: "moved" | "dropped" | "edge"; id: string; index: number; total: number }
  /** The grab ended with the item back where it was grabbed. */
  | { kind: "cancelled"; id: string }
  /** A cross-axis arrow found no list in that direction that accepts the item. */
  | { kind: "noTarget"; id: string }
  /** `dropped`: the grab ended; otherwise the item is still held in `to`. */
  | { kind: "movedList"; id: string; from: string; to: string; dropped: boolean };

/**
 * Spread onto the consumer's own item element. `class` is a STRING: a bare `v-bind` of an object class
 * rewrites the computed it came from in place.
 */
export type SortableItemAttrsType = {
  "data-sortable-id": string;
  class: string;
  tabindex?: "0";
  role?: "button";
  "aria-pressed"?: "true" | "false";
  onKeydown?: (event: KeyboardEvent) => void;
  onBlur?: (event?: FocusEvent) => void;
};

/** A grab starting, by pointer or keyboard. `from` is the list it starts in. */
export type SortableGrabPayloadType = { id: string; from: string };

/** A grab ending — dropped, cancelled or let go — in whichever list holds it by then. */
export type SortableReleasePayloadType = { id: string };

/** Spread onto the element that takes the keyboard in a list with a separate `handle`. */
export type SortableHandleAttrsType = {
  class: string;
  tabindex: "0";
  "aria-pressed": "true" | "false";
  onKeydown: (event: KeyboardEvent) => void;
  onBlur: (event?: FocusEvent) => void;
};

export interface IUseSortableListOptions {
  /** Names this list in move payloads, in `accepts` and in a sibling's `listOrder`. */
  name: MaybeRefOrGetter<string>;
  /** Ids in render order. The single source of truth — the DOM is only a projection of it. */
  items: () => readonly string[];
  /** Lists sharing a group exchange items. */
  group?: MaybeRefOrGetter<string> | Ref<string | undefined> | (() => string | undefined);
  /**
   * Ordered names of this list and its siblings in the group. The cross-axis arrows walk it one list at a
   * time, skipping lists that are not mounted or refuse the item, and stop at either end.
   */
  listOrder?:
    MaybeRefOrGetter<readonly string[]> | Ref<readonly string[] | undefined> | (() => readonly string[] | undefined);
  /**
   * Per-item acceptance, asked on the pointer path (SortableJS `put`) AND the keyboard path. `from` is the list
   * the item leaves in the move this check gates: for the pointer, the list the drag started in, as a drag makes
   * its one move at the drop; for the keyboard, the list holding the grab, as every keyboard step between lists
   * is a move of its own — A → B → C asks C about an item from B. Called on every check, so it may close over
   * reactive state.
   */
  accepts?: (id: string, from: string) => boolean;
  /**
   * Set on the list the item leaves: a keyboard move out of it into another list drops the item there instead
   * of keeping it held, and Escape no longer brings it back.
   */
  dropOnListChange?: MaybeRefOrGetter<boolean>;
  /**
   * Drag by a handle instead of the whole item; the keyboard then goes through `handleAttrs`. `true` drags
   * by the element `handleAttrs` is bound to; a selector adds whatever it matches to that pointer grip.
   * Read once.
   */
  // eslint-disable-next-line sonarjs/no-redundant-optional -- false positive: the union has no `undefined`
  handle?: boolean | string;
  /** Elements inside an item that must never start a drag — controls sitting inside the handle. Read once. */
  filter?: string;
  orientation?: MaybeRefOrGetter<SortableOrientationType>;
  /** While true the list is inert and its items keep their own behaviour. */
  disabled?: MaybeRefOrGetter<boolean>;
  /** Same-list reorder, as the full new order. */
  onReorder: (ids: string[]) => void;
  /** Cross-list move. Whoever owns both arrays applies it — never this list alone — and synchronously: a move
   * not applied by the next render counts as refused, and focus cannot follow the item into the other list. */
  onMove?: (payload: SortableMovePayloadType) => void;
  onAnnounce?: (signal: SortableSignalType) => void;
  onGrab?: (payload: SortableGrabPayloadType) => void;
  onRelease?: (payload: SortableReleasePayloadType) => void;
}

export const SORTABLE_ITEM_ATTRIBUTE = "data-sortable-id";
export const SORTABLE_NAME_ATTRIBUTE = "data-sortable-name";
export const HANDLE_SELECTOR = ".vc-sortable__handle";

// Picked from the item type, so the keyboard contract cannot grow a key the item type lacks.
type KeyboardAttrsType = Required<Pick<SortableItemAttrsType, "tabindex" | "aria-pressed" | "onKeydown" | "onBlur">>;

// Where a keyboard grab began, so Escape can undo every move it made, across lists too — while that list takes it.
type GrabOriginType = { list: string; index: number };

type RegisteredListType = {
  accepts?: (id: string, from: string) => boolean;
  isEnabled: () => boolean;
  focusItem: (id: string) => void;
  items: () => readonly string[];
  isGrabbed: (id: string) => boolean;
  announce: (signal: SortableSignalType) => void;
  /** Takes over a grab that a sibling's cross-axis arrow carried into this list. */
  adopt: (id: string, origin: GrabOriginType) => void;
  /** Lets go of a grab that came from `list`, whose indices a pointer press there has just captured. */
  releaseFrom: (list: string) => void;
  /** Whether a pointer release on `node` landed in this list's container. */
  holds: (node: Node) => boolean;
};

// The keyboard has no drop target under a pointer to ask, so a list needs to ask its siblings directly.
const listsByGroup = new Map<string, Map<string, RegisteredListType>>();
const mountedLists = new WeakSet<RegisteredListType>();
// SortableJS keeps one drag for the whole page, and any instance's `destroy` ends it with no `onEnd`.
const pointerDrags = new Set<() => void>();

function isFocusFree(): boolean {
  return !document.activeElement || document.activeElement === document.body;
}

// A moved item's control unmounts here and mounts there, which drops focus to <body>; the owner has
// applied the move by the next render, so focus follows it — unless the owner placed it already.
function followInto(list: RegisteredListType | undefined, id: string): void {
  void nextTick(() => {
    if (isFocusFree()) {
      list?.focusItem(id);
    }
  });
}

// A keyboard move carries the control; the browser does not scroll after an element it already focused, nor
// after `preventScroll`. Optional: jsdom, where consumers test their lists, has no `scrollIntoView`.
function focusInView(target: HTMLElement | null | undefined): void {
  target?.focus({ preventScroll: true });
  target?.scrollIntoView?.({ block: "nearest" });
}

// Loaded by the first list, not at boot: most visitors never meet one.
let sortableClass: Promise<typeof Sortable> | undefined;

function loadSortable(): Promise<typeof Sortable> {
  sortableClass ??= import("sortablejs").then(
    (module) => module.default,
    (error: unknown) => {
      sortableClass = undefined;
      warn(`failed to load sortablejs: ${String(error)}`);
      throw error;
    },
  );
  return sortableClass;
}

function warn(text: string): void {
  // eslint-disable-next-line no-console
  console.warn(`[useSortableList] ${text}`);
}

// Where a pointer drag was let go: a touch ends with its point in `changedTouches`.
function releasePoint(event: Event | undefined): { clientX: number; clientY: number } | undefined {
  let point: Touch | MouseEvent | undefined;
  if (typeof TouchEvent !== "undefined" && event instanceof TouchEvent) {
    point = event.changedTouches[0];
  } else if (event instanceof MouseEvent) {
    point = event;
  }
  return point && { clientX: point.clientX, clientY: point.clientY };
}

function moveWithin(items: readonly string[], id: string, index: number): string[] {
  const ids = items.filter((candidate) => candidate !== id);
  ids.splice(index, 0, id);
  return ids;
}

/**
 * Pointer and keyboard reordering for a container this caller renders. SortableJS moves DOM nodes; this
 * undoes every move and reports it instead, so state alone drives the render.
 *
 * Keyboard: Space/Enter grabs and drops, arrows along `orientation` move, Escape puts it back, blur
 * cancels, and the cross-axis arrows move the item along `listOrder`. The grab travels with the item, so it is
 * held until dropped whichever list it is in, and Escape or blur returns it to where it was grabbed — unless
 * `dropOnListChange` ends it on arrival, or the list it was grabbed in no longer takes it, which drops it
 * where it is. Focus follows it into the sibling list unless the owner has already moved focus elsewhere.
 */
export function useSortableList(
  container: MaybeRefOrGetter<HTMLElement | null | undefined>,
  options: IUseSortableListOptions,
) {
  const isWholeItemDrag = typeof options.handle === "string" ? !options.handle.trim() : !options.handle;

  const grabbedId = ref<string>();
  let origin: GrabOriginType | undefined;

  const nameOf = () => toValue(options.name);
  const groupOf = () => toValue<string | undefined>(options.group);
  const orderOf = () => toValue<readonly string[] | undefined>(options.listOrder);
  const isEnabled = () => !toValue(options.disabled);
  const canChangeList = () => (orderOf()?.length ?? 0) > 1;

  function announce(signal: SortableSignalType): void {
    options.onAnnounce?.(signal);
  }

  function isGrabbed(id: string): boolean {
    return grabbedId.value === id;
  }

  // Silent: each caller reports the release itself, or hands the grab on.
  function clearGrab(): void {
    grabbedId.value = undefined;
    origin = undefined;
  }

  function end(): void {
    const id = grabbedId.value;
    clearGrab();
    if (id !== undefined) {
      options.onRelease?.({ id });
    }
  }

  const siblingsOf = () => listsByGroup.get(groupOf() ?? "");

  // Vue's `insertBefore` blurs the moved node in Chrome and WebKit, and blur cancels a grab — so an
  // unguarded move snaps straight back. Ignore that self-inflicted blur until the refocus has run.
  // Focus the owner moved elsewhere stays there, as after a move between lists.
  let isRefocusing = false;

  function refocus(target: HTMLElement | null): void {
    isRefocusing = true;
    void nextTick(() => {
      if (isFocusFree() || document.activeElement === target) {
        focusInView(target);
      }
      isRefocusing = false;
    });
  }

  function grab(id: string): void {
    const items = options.items();
    const index = items.indexOf(id);
    if (index < 0) {
      return;
    }
    grabbedId.value = id;
    origin = { list: nameOf(), index };
    options.onGrab?.({ id, from: nameOf() });
    announce({ kind: "grabbed", id, index, total: items.length, canChangeList: canChangeList() });
  }

  function drop(id: string): void {
    const items = options.items();
    end();
    announce({ kind: "dropped", id, index: items.indexOf(id), total: items.length });
  }

  // A keyboard move between lists is announced once the owner's render shows where the item is, by the list
  // holding it, from its place there — whatever the owner did with the move. No list of the group: silence.
  // A node as `follow`: focus follows only if that render removed it.
  function announceLanding(id: string, start: GrabOriginType | undefined, follow: boolean | Node): void {
    const from = nameOf();
    void nextTick(() => {
      const landed = [...(siblingsOf() ?? [])].find(([, entry]) => entry.items().includes(id));
      if (!landed) {
        return;
      }
      const [to, list] = landed;
      const ids = list.items();
      const index = ids.indexOf(id);
      const isHeld = list.isGrabbed(id);
      if (!isHeld && to === start?.list && index === start.index) {
        list.announce({ kind: "cancelled", id });
      } else if (to === from) {
        list.announce({ kind: "dropped", id, index, total: ids.length });
      } else {
        list.announce({ kind: "movedList", id, from, to, dropped: !isHeld });
      }
      if (follow instanceof Node ? !follow.isConnected : follow) {
        followInto(list, id);
      }
    });
  }

  // `target` only from Escape: putting the item back blurs it, so focus needs restoring. Blur-cancel
  // passes none — the user is tabbing away, and pulling focus back would trap them. `nextFocus`: where the
  // blur sends focus — focus follows the item if the render that returns it removed that element, wherever it was.
  function cancel(id: string, target?: HTMLElement | null, nextFocus?: Node): void {
    const from = origin;
    clearGrab();

    if (from && from.list !== nameOf()) {
      const home = siblingsOf()?.get(from.list);
      // Refused, or gone, as a keyboard move there would find it: the item stays where it is.
      if (home?.isEnabled() && home.accepts?.(id, nameOf()) !== false) {
        options.onMove?.({ id, from: nameOf(), to: from.list, index: from.index });
      }
      options.onRelease?.({ id });
      announceLanding(id, from, target ? true : (nextFocus ?? false));
      return;
    }

    options.onReorder(moveWithin(options.items(), id, from?.index ?? 0));
    options.onRelease?.({ id });
    announce({ kind: "cancelled", id });

    if (target) {
      refocus(target);
    }
  }

  function step(id: string, delta: number, target: HTMLElement | null): void {
    const items = options.items();
    const from = items.indexOf(id);
    const to = from + delta;
    if (from < 0) {
      return;
    }
    if (to < 0 || to >= items.length) {
      announce({ kind: "edge", id, index: from, total: items.length });
      return;
    }
    options.onReorder(moveWithin(items, id, to));
    announce({ kind: "moved", id, index: to, total: items.length });
    refocus(target);
  }

  function stepList(id: string, delta: number): void {
    const order = orderOf() ?? [];
    const name = nameOf();
    const siblings = siblingsOf();

    for (let index = order.indexOf(name) + delta; index >= 0 && index < order.length; index += delta) {
      const target = order[index];
      const sibling = siblings?.get(target);
      // Refused as the pointer would be: SortableJS drops nothing into a disabled list either.
      if (target === name || !sibling?.isEnabled() || sibling.accepts?.(id, name) === false) {
        continue;
      }
      const carried = origin ?? { list: name, index: options.items().indexOf(id) };
      const isDropped = Boolean(toValue(options.dropOnListChange));
      clearGrab();
      options.onMove?.({ id, from: name, to: target });
      if (isDropped) {
        options.onRelease?.({ id });
      } else {
        // The grab travels with the item: the sibling holds it from here, so the next key acts there.
        sibling.adopt(id, carried);
      }
      announceLanding(id, carried, true);
      return;
    }

    announce({ kind: "noTarget", id });
  }

  function focusItem(id: string): void {
    const item = [...(toValue(container)?.querySelectorAll<HTMLElement>(`[${SORTABLE_ITEM_ATTRIBUTE}]`) ?? [])].find(
      (candidate) => candidate.getAttribute(SORTABLE_ITEM_ATTRIBUTE) === id,
    );
    const target = isWholeItemDrag ? item : item?.querySelector<HTMLElement>(HANDLE_SELECTOR);
    focusInView(target);
  }

  function onKeydown(event: KeyboardEvent, id: string): void {
    // The item's or handle's listener also hears keys bubbling from controls inside it, which keep their own.
    const isFromDescendant = event.target instanceof Node && event.target !== event.currentTarget;
    if (!isEnabled() || isFromDescendant) {
      return;
    }

    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (isGrabbed(id)) {
        drop(id);
      } else {
        grab(id);
      }
      return;
    }

    if (!isGrabbed(id)) {
      return;
    }

    const target = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;

    if (event.key === "Escape") {
      event.preventDefault();
      cancel(id, target);
      return;
    }

    onArrow(event, id, target);
  }

  function onArrow(event: KeyboardEvent, id: string, target: HTMLElement | null): void {
    const [back, forward, listBack, listForward] =
      toValue(options.orientation) === "horizontal"
        ? ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]
        : ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];

    if (event.key === back || event.key === forward) {
      event.preventDefault();
      step(id, event.key === back ? -1 : 1, target);
      return;
    }

    if (canChangeList() && (event.key === listBack || event.key === listForward)) {
      event.preventDefault();
      stepList(id, event.key === listBack ? -1 : 1);
    }
  }

  function onBlur(id: string, event?: FocusEvent): void {
    if (!isRefocusing && isGrabbed(id)) {
      cancel(id, undefined, event?.relatedTarget instanceof Node ? event.relatedTarget : undefined);
    }
  }

  function keyboardAttrs(id: string): KeyboardAttrsType {
    return {
      tabindex: "0",
      "aria-pressed": isGrabbed(id) ? "true" : "false",
      onKeydown: (event) => onKeydown(event, id),
      onBlur: (event) => onBlur(id, event),
    };
  }

  function itemAttrs(id: string): SortableItemAttrsType {
    if (!isEnabled()) {
      return { [SORTABLE_ITEM_ATTRIBUTE]: id, class: "" };
    }

    const classes = ["vc-sortable__item"];
    if (isWholeItemDrag) {
      classes.push("vc-sortable__item--whole");
    }
    if (isGrabbed(id)) {
      classes.push("vc-sortable__item--grabbed");
    }

    const attrs: SortableItemAttrsType = { [SORTABLE_ITEM_ATTRIBUTE]: id, class: classes.join(" ") };

    return isWholeItemDrag ? { ...attrs, role: "button", ...keyboardAttrs(id) } : attrs;
  }

  /** Null while the list is disabled, and for a list that drags by the whole item. */
  // eslint-disable-next-line sonarjs/function-return-type -- false positive: the rule exempts null returns
  function handleAttrs(id: string): SortableHandleAttrsType | null {
    if (isWholeItemDrag || !isEnabled()) {
      return null;
    }

    return { class: "vc-sortable__handle", ...keyboardAttrs(id) };
  }

  // Where the dragged node sat, so it goes back between the same neighbours — the index alone lands it
  // outside a v-for's anchors when the list is followed by other content.
  // `undefined` once the node is back.
  let originSibling: Node | null | undefined;
  let dragged: { id: string; item: HTMLElement; from: HTMLElement; oldIndex: number } | undefined;

  // A drag cut short by any list's `destroy` gets no `onEnd`, and SortableJS's cleanup skips the node: it goes
  // back, without its drag-state classes — unless the owner has unmounted it meanwhile.
  function endPointerDrag(): void {
    const drag = dragged;
    dragged = undefined;
    pointerDrags.delete(endPointerDrag);
    const isMisplaced = drag?.item.parentNode !== drag?.from || drag?.item.nextSibling !== originSibling;
    if (drag?.item.isConnected) {
      // Only a node that moved: re-inserting one in place would drop its focus.
      if (originSibling !== undefined && isMisplaced) {
        restore(drag.item, drag.from, drag.oldIndex);
      }
      drag.item.classList.remove("sortable-chosen", "vc-sortable__item--ghost");
      drag.item.removeAttribute("draggable");
    }
    if (drag) {
      options.onRelease?.({ id: drag.id });
    }
  }

  function holds(node: Node): boolean {
    return toValue(container)?.contains(node) ?? false;
  }

  // Released outside this list and every sibling that would take the item, it goes back where the drag started,
  // whatever placeholder was showing. Not SortableJS's `revertOnSpill`: it asks only the list holding the
  // placeholder, which a list takes from a sibling's padding only past its own 10px spacer, so a release there
  // would go back. SortableJS passes the event that ended the drag; its types leave it out.
  function releasedOutside(event: Sortable.SortableEvent & { originalEvent?: Event }): boolean {
    // Every list takes a native drag's dragover, so a release on one sends a `drop` first: a bare `dragend` is a
    // cancel (Escape) or a release elsewhere, and Firefox gives it no coordinates.
    if (event.originalEvent?.type === "dragend") {
      return true;
    }
    const point = releasePoint(event.originalEvent);
    if (!point) {
      return false;
    }
    // Null past the viewport's edge, where no list is.
    const hit = document.elementFromPoint(point.clientX, point.clientY);
    if (!hit) {
      return true;
    }
    if (holds(hit)) {
      return false;
    }
    const id = event.item.getAttribute(SORTABLE_ITEM_ATTRIBUTE) ?? "";
    return ![...(siblingsOf()?.values() ?? [])].some(
      (list) => list.isEnabled() && list.accepts?.(id, nameOf()) !== false && list.holds(hit),
    );
  }

  function restore(item: HTMLElement, from: HTMLElement, oldIndex: number): void {
    const saved = originSibling?.parentNode === from ? originSibling : null;
    originSibling = undefined;
    // Removed before the fallback index is read: with the item still in place, a backward move reads one short.
    item.remove();
    from.insertBefore(item, saved ?? from.children[oldIndex] ?? null);
  }

  // eslint-disable-next-line sonarjs/function-return-type -- SortableJS takes a group name or a group object
  function groupOption(group: string | undefined): Sortable.Options["group"] {
    if (!group || !options.accepts) {
      return group;
    }
    const accepts = options.accepts;

    return {
      name: group,
      // Its own group, not `true`: SortableJS reads `true` from a function as "any group".
      put: (_to, from, dragEl) =>
        accepts(dragEl.getAttribute(SORTABLE_ITEM_ATTRIBUTE) ?? "", from.el.getAttribute(SORTABLE_NAME_ATTRIBUTE) ?? "")
          ? [group]
          : false,
    };
  }

  function pointerHandle(): string | undefined {
    if (typeof options.handle === "string") {
      return options.handle.trim() ? `${HANDLE_SELECTOR}, ${options.handle}` : undefined;
    }
    return options.handle ? HANDLE_SELECTOR : undefined;
  }

  function create(SortableClass: typeof Sortable, el: HTMLElement): Sortable {
    return new SortableClass(el, {
      group: groupOption(groupOf()),
      handle: pointerHandle(),
      filter: options.filter,
      // Without it the filter preventDefaults the mousedown and the control inside the handle loses its click.
      preventOnFilter: false,
      // Items are what `itemAttrs` stamped; anything else in the container keeps its place.
      draggable: `[${SORTABLE_ITEM_ATTRIBUTE}]`,
      animation: 150,
      ghostClass: "vc-sortable__item--ghost",
      dragClass: "vc-sortable__item--drag",
      disabled: !isEnabled(),

      // SortableJS defaults to `delay: 0` and preventDefaults every touchmove once a tap registers, so a
      // swipe starting on an item drags instead of scrolling. `delayOnTouchOnly` exempts the mouse.
      delay: 200,
      delayOnTouchOnly: true,
      touchStartThreshold: 5,

      // Indices are captured at choose: end (not cancel) the grab here, and any grab carried out of this list.
      onChoose: () => {
        end();
        siblingsOf()?.forEach((list) => list.releaseFrom(nameOf()));
      },

      onStart: (event: Sortable.SortableEvent) => {
        originSibling = event.item.nextSibling;
        const id = event.item.getAttribute(SORTABLE_ITEM_ATTRIBUTE);
        if (id) {
          dragged = { id, item: event.item, from: event.from, oldIndex: event.oldIndex ?? 0 };
          pointerDrags.add(endPointerDrag);
          options.onGrab?.({ id, from: nameOf() });
        }
      },

      // Draggable indices, never plain ones: other children of the container would shift them.
      onUpdate: (event: Sortable.SortableEvent) => {
        // Asked before the restore, which reflows the lists under the release point.
        const isOutside = releasedOutside(event);
        restore(event.item, event.from, event.oldIndex ?? 0);
        if (isOutside) {
          return;
        }

        // By id: the items may have changed since the press captured `oldDraggableIndex`.
        const id = event.item.getAttribute(SORTABLE_ITEM_ATTRIBUTE);
        const items = options.items();
        if (id && items.includes(id)) {
          options.onReorder(moveWithin(items, id, event.newDraggableIndex ?? 0));
        }
      },

      // Cross-list. `onEnd` fires once per drag, unlike separate onAdd/onRemove, which double-apply.
      onEnd: (event: Sortable.SortableEvent) => {
        const id = event.item.getAttribute(SORTABLE_ITEM_ATTRIBUTE);

        if (event.from !== event.to) {
          const isOutside = releasedOutside(event);
          // Back into the source list — state is what moves the item across.
          restore(event.item, event.from, event.oldIndex ?? 0);

          const to = event.to.getAttribute(SORTABLE_NAME_ATTRIBUTE);
          if (id && to && !isOutside) {
            options.onMove?.({ id, from: nameOf(), to, index: event.newDraggableIndex ?? undefined });
          }
        }

        endPointerDrag();
      },
    });
  }

  let sortable: Sortable | undefined;

  function build(SortableClass: typeof Sortable, el: HTMLElement): () => void {
    const instance = create(SortableClass, el);
    sortable = instance;
    return () => {
      // `destroy` ends whatever drag is on the page, any list's, and leaves a fallback drag's ghost behind.
      const ghost = SortableClass.ghost;
      instance.destroy();
      ghost?.remove();
      sortable = undefined;
      [...pointerDrags].forEach((endDrag) => endDrag());
    };
  }

  watch(
    () => toValue(container),
    (el, _previous, onCleanup) => {
      if (!el) {
        return;
      }
      let isGone = false;
      let teardown: (() => void) | undefined;
      onCleanup(() => {
        isGone = true;
        teardown?.();
      });
      // The keyboard needs none of it: it works before the load ends, and after a failed one, which leaves
      // this list without the pointer and lets the next list to mount try again.
      void loadSortable().then(
        (SortableClass) => {
          if (!isGone) {
            teardown = build(SortableClass, el);
          }
        },
        // Warned once by `loadSortable`, not once per list waiting on it.
        () => undefined,
      );
    },
    // Sync: the load starts the moment the element exists, as an `onMounted` would, whenever that is.
    { immediate: true, flush: "sync" },
  );

  // The list's name is what a sibling's drop reports as its target, so the list stamps it itself — a
  // caller rendering its own container need not know the attribute.
  watch([() => toValue(container), nameOf], ([el, name]) => el?.setAttribute(SORTABLE_NAME_ATTRIBUTE, name), {
    immediate: true,
    flush: "sync",
  });

  // An item that leaves the list while held lets go here, before the render removes it: not every engine
  // blurs a removed element (Chrome does, jsdom does not), and a blur-cancel would put it back.
  watch(options.items, (ids) => {
    if (grabbedId.value !== undefined && !ids.includes(grabbedId.value)) {
      end();
    }
  });

  watch(isEnabled, (enabled) => {
    sortable?.option("disabled", !enabled);
    if (!enabled) {
      end();
    }
  });

  watch(groupOf, (group) => sortable?.option("group", groupOption(group)));

  watch(
    [groupOf, nameOf],
    ([group, name], _previous, onCleanup) => {
      if (!group) {
        return;
      }
      const lists = listsByGroup.get(group) ?? new Map<string, RegisteredListType>();
      listsByGroup.set(group, lists);
      const adopt = (id: string, carried: GrabOriginType) => {
        grabbedId.value = id;
        origin = carried;
        // An owner that refused the move leaves nothing here to hold.
        void nextTick(() => {
          if (grabbedId.value === id && !options.items().includes(id)) {
            end();
          }
        });
      };
      const releaseFrom = (list: string) => {
        if (origin?.list === list) {
          end();
        }
      };
      const entry: RegisteredListType = {
        accepts: options.accepts,
        isEnabled,
        focusItem,
        items: options.items,
        isGrabbed,
        announce,
        adopt,
        releaseFrom,
        holds,
      };
      const previous = lists.get(name);
      lists.set(name, entry);
      mountedLists.add(entry);
      if (import.meta.env.DEV && previous) {
        void nextTick(() => {
          if (mountedLists.has(previous) && mountedLists.has(entry)) {
            warn(`two mounted lists share group "${group}" and name "${name}": moves reach only the newer one.`);
          }
        });
      }
      onCleanup(() => {
        mountedLists.delete(entry);
        // A list remounting under the same name registers before the old one cleans up.
        if (lists.get(name) === entry) {
          lists.delete(name);
        }
        if (!lists.size && listsByGroup.get(group) === lists) {
          listsByGroup.delete(group);
        }
      });
    },
    { immediate: true },
  );

  if (import.meta.env.DEV) {
    let hasWarnedOrder = false;
    watch(
      [orderOf, groupOf, nameOf],
      ([order, group, name]) => {
        if (!order || hasWarnedOrder) {
          return;
        }
        if (!group) {
          hasWarnedOrder = true;
          warn("`listOrder` needs a `group`: without one no sibling list can take the item.");
        } else if (!order.includes(name)) {
          hasWarnedOrder = true;
          warn(`\`listOrder\` does not include this list's name "${name}": the cross-axis arrows cannot find it.`);
        }
      },
      { immediate: true },
    );
  }

  // A list unmounting with an item held ends that grab: no blur is coming if focus is elsewhere.
  onScopeDispose(end);

  return { grabbedId: readonly(grabbedId), isGrabbed, itemAttrs, handleAttrs, release: end };
}
