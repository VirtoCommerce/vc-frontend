<template>
  <div ref="root" class="vc-menu-list" :role="role">
    <slot />
  </div>
</template>

<script setup lang="ts">
import { useEventListener, useResizeObserver } from "@vueuse/core";
import { computed, onMounted, provide, shallowReactive, shallowRef, toRef, useAttrs, useTemplateRef } from "vue";
import { getRovingFocusTarget } from "@/ui-kit/utilities";
import { VC_MENU_LIST_ITEM_ROLES, vcMenuListKey } from "./vc-menu-list-context";

interface IProps {
  /**
   * `listbox`: a choice of options; items become `role="option"` and `aria-selected` follows `active`.
   * `menu`: actions or links; items become `role="menuitem"`.
   */
  role: VcMenuListRoleType;
}

const props = defineProps<IProps>();

defineSlots<{
  /** `VcMenuItem` rows, at any depth (a VcScrollbar between them is fine). Name the list with `aria-label` or `aria-labelledby`. Hide a row with `v-if`: the keys skip one hidden by `v-show` or a class, but it can still be the tab stop. */
  default?: () => unknown;
}>();

const attrs = useAttrs();
const root = useTemplateRef<HTMLElement>("root");
const items = shallowReactive(new Set<VcMenuListItemType>());
const lastFocused = shallowRef<VcMenuListItemType | null>(null);

function contains(item: VcMenuListItemType): boolean {
  const el = item.el();

  return !!el && !!root.value?.contains(el);
}

// No checkVisibility (jsdom): every item counts as shown.
function isShown(el: HTMLElement): boolean {
  return el.checkVisibility?.({ visibilityProperty: true }) ?? true;
}

function isBefore(a: VcMenuListItemType, b: VcMenuListItemType): boolean {
  return (a.el()!.compareDocumentPosition(b.el()!) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

// Sorted by DOM position on each call: a keyed re-order moves elements without touching the registered set. The
// computeds below cache the result, so with no active item a bare re-order keeps the stop on the old first item
// until focus, `active`, `disabled` or the set of items changes. Visibility is not reactive, so only the keys read it:
// a cached stop that left hidden rows out would stay empty in a list mounted hidden (VcPopover's content) once shown.
function getEnabledItems(): VcMenuListItemType[] {
  return Array.from(items)
    .filter((item) => !item.disabled() && contains(item))
    .sort((a, b) => (isBefore(a, b) ? -1 : 1));
}

const activeItem = computed(() => getEnabledItems().find((item) => item.active()));

// While focus is inside, the item focused last is the stop whatever `active` does; leaving the list forgets it, so
// the list is entered again at its selection.
useEventListener(root, "focusout", (event: FocusEvent) => {
  const next = event.relatedTarget;

  if (!(next instanceof Node) || !root.value?.contains(next)) {
    lastFocused.value = null;
  }
});

const tabStop = computed(() => {
  const enabledItems = getEnabledItems();

  if (lastFocused.value && enabledItems.includes(lastFocused.value)) {
    return lastFocused.value;
  }

  return activeItem.value ?? enabledItems[0];
});

function register(item: VcMenuListItemType): () => void {
  items.add(item);

  return () => {
    items.delete(item);

    if (lastFocused.value === item) {
      lastFocused.value = null;
    }
  };
}

// On the element, not in the template: a handler there trips vuejs-accessibility/no-static-element-interactions.
useEventListener(root, "keydown", (event: KeyboardEvent) => {
  // A vertical list: Left and Right stay with the page (the shared helper steps on them for rows of items).
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    return;
  }

  const elements = getEnabledItems()
    .map((item) => item.el()!)
    .filter(isShown);
  const target = root.value && getRovingFocusTarget(event, elements, root.value);

  if (!target) {
    return;
  }

  event.preventDefault();
  target.focus();
});

// Within the list's own scroller only: scrollIntoView would move the page too, and a popover just shown may not be placed yet.
function revealActiveItem(): void {
  const el = activeItem.value?.el();

  // A hidden row (v-show) measures all zeros, which would read as a row above the scroller.
  if (!el || !isShown(el)) {
    return;
  }

  for (let node = el.parentElement; node && root.value?.contains(node); node = node.parentElement) {
    if (node.scrollHeight <= node.clientHeight || !["auto", "scroll"].includes(getComputedStyle(node).overflowY)) {
      continue;
    }

    const box = node.getBoundingClientRect();
    const row = el.getBoundingClientRect();

    if (row.top < box.top) {
      node.scrollTop -= box.top - row.top;
    } else if (row.bottom > box.bottom) {
      node.scrollTop += row.bottom - box.bottom;
    }

    return;
  }
}

// A list mounted hidden (VcPopover's content stays mounted while closed) shows its selection each time it is shown,
// not wherever it was last scrolled to; a resize while shown leaves the scroll to the user.
let wasShown = false;

useResizeObserver(root, () => {
  const shown = !!root.value && isShown(root.value);

  if (shown && !wasShown) {
    revealActiveItem();
  }

  wasShown = shown;
});

/** Focuses the tab stop: inside the list the item focused last; otherwise the enabled `active` item, else the first enabled one (a row hidden by `v-show` counts). */
function focus(): void {
  tabStop.value?.el()?.focus();
}

onMounted(() => {
  if (!import.meta.env.DEV) {
    return;
  }

  if (!attrs["aria-label"] && !attrs["aria-labelledby"]) {
    // eslint-disable-next-line no-console
    console.warn("[VcMenuList] Name the list with `aria-label` or `aria-labelledby`.");
  }

  const host = root.value?.parentElement;

  if (host?.matches("ul, ol") || host?.closest('[role="listbox"], [role="menu"]')) {
    // eslint-disable-next-line no-console
    console.warn("[VcMenuList] It sits in another list (VcDropdownMenu renders one): put it in VcPopover's #content.");
  }
});

provide(vcMenuListKey, {
  listRole: toRef(props, "role"),
  itemRole: computed(() => VC_MENU_LIST_ITEM_ROLES[props.role][0]),
  contains,
  isTabStop: (item) => tabStop.value === item,
  onItemFocus: (item) => {
    lastFocused.value = item;
  },
  register,
});

defineExpose({ focus });
</script>
