<template>
  <VcPopover
    v-if="hasSlotContent($slots.default?.())"
    ref="popover"
    class="vc-action-menu"
    :placement="placement"
    :disabled="isTriggerHidden"
    :offset-options="4"
    width="max-content"
    radius="var(--vc-action-menu-radius, var(--vc-radius, 0.5rem))"
    enable-teleport
    lazy
    shadow
    @keydown="stopRepeatedKey"
    @toggle="onToggle"
  >
    <template #trigger="{ triggerProps }">
      <slot name="trigger" :trigger-props="{ ...triggerProps, 'aria-haspopup': 'menu' }">
        <VcButton
          v-bind="triggerProps"
          aria-haspopup="menu"
          :aria-label="label"
          icon="ellipsis-vertical"
          color="secondary"
          variant="ghost"
          size="xs"
          icon-size="1.25rem"
        />
      </slot>
    </template>

    <template #content="{ close }">
      <VcMenuList
        ref="list"
        role="menu"
        class="vc-action-menu__list"
        tabindex="-1"
        :aria-label="label"
        @focus="focusItem"
        @click.capture="onListClick($event, close)"
        @keydown="onListKeydown($event, close)"
      >
        <slot />
      </VcMenuList>
    </template>
  </VcPopover>
</template>

<script setup lang="ts">
import { useResizeObserver } from "@vueuse/core";
import { computed, nextTick, ref, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { findFirstFocusableElement, hasSlotContent } from "@/ui-kit/utilities";
import { Logger } from "@/ui-kit/utilities/logger";
import VcButton from "../button/vc-button.vue";
import VcMenuList from "../menu-list/vc-menu-list.vue";
import VcPopover from "../popover/vc-popover.vue";
import type { ComponentPublicInstance } from "vue";

interface IProps {
  /** Names the ⋮ button and the menu; a custom `#trigger` names itself. In a list of cards, include the record's name. Default: "Actions", translated. */
  ariaLabel?: string;
  placement?: VcPopoverPlacementType;
}

const props = withDefaults(defineProps<IProps>(), {
  placement: "bottom-end",
});

defineSlots<{
  /** `VcMenuItem` rows, or `VcProductActionsButton`s, which are drawn as such rows here. The menu hides when the slot is empty; a component that renders nothing still counts as content, so put the `v-if` on it here. */
  default?: () => unknown;
  /** Replaces the ⋮ button. Bind `triggerProps` to your button and give it a name. */
  trigger?: (scope: { triggerProps: VcActionMenuTriggerPropsType }) => unknown;
}>();

const { t } = useI18n();

const popover = useTemplateRef<ComponentPublicInstance>("popover");
const list = useTemplateRef<InstanceType<typeof VcMenuList>>("list");
const label = computed(() => props.ariaLabel || t("ui_kit.labels.actions"));

const isTriggerHidden = ref(false);

let isMarkupChecked = false;

// The panel is teleported, so the popover's root holds the trigger only.
function getTriggerRoot(): HTMLElement | undefined {
  return popover.value?.$el as HTMLElement | undefined;
}

function getListRoot(): HTMLElement | undefined {
  return list.value?.$el as HTMLElement | undefined;
}

function focusTrigger(): void {
  const root = getTriggerRoot();

  if (root) {
    findFirstFocusableElement(root, {})?.focus();
  }
}

function hasName(element: Element): boolean {
  const naming = ["aria-label", "aria-labelledby", "title", "alt"].map((name) => `[${name}]:not([${name}=""])`).join();

  return !!element.textContent?.trim() || element.matches(naming) || !!element.querySelector(naming);
}

function warnAboutMarkup(): void {
  const trigger = getTriggerRoot()?.querySelector("[aria-haspopup]");

  if (!trigger) {
    // eslint-disable-next-line no-console
    console.warn("[VcActionMenu] Bind `triggerProps` to the button in the `#trigger` slot.");
  } else if (!hasName(trigger)) {
    // eslint-disable-next-line no-console
    console.warn("[VcActionMenu] The button in the `#trigger` slot has no name: give it text or an `aria-label`.");
  }

  if (!getListRoot()?.querySelector('[role="menuitem"]')) {
    // eslint-disable-next-line no-console
    console.warn("[VcActionMenu] The menu has no menu items: put `VcMenuItem` rows in the default slot.");
  }

  // The list's keys skip it, and Tab closes the menu, so the keyboard cannot reach it.
  if (getListRoot()?.querySelector(':is(button, a):not([role="menuitem"])')) {
    Logger.warn(
      "[VcActionMenu] A button or link in the menu is not a menu item: use `VcMenuItem` or `VcProductActionsButton`.",
    );
  }
}

// Also when the list itself gets focus: a press on a disabled row gives it to the nearest focusable ancestor.
function focusItem(): void {
  // preventScroll: on opening the panel is not placed yet, so a plain focus() can scroll the page to it.
  list.value?.focus({ preventScroll: true });

  const root = getListRoot();

  // No enabled item: the list takes focus itself, so the keys work.
  if (!root?.contains(document.activeElement)) {
    root?.focus({ preventScroll: true });
  }
}

// A trigger hidden by a media query would leave the open panel in the page's corner.
useResizeObserver(popover, () => {
  isTriggerHidden.value = getTriggerRoot()?.getClientRects().length === 0;
});

async function onToggle(opened: boolean): Promise<void> {
  if (!opened) {
    return;
  }

  await nextTick();

  focusItem();

  if (import.meta.env.DEV && !isMarkupChecked) {
    isMarkupChecked = true;
    warnAboutMarkup();
  }
}

// A held Enter clicks on every repeat: it would run the first item on opening and reopen the menu after a choice.
// A held Escape would go on from the closed menu to the modal around it.
function stopRepeatedKey(event: KeyboardEvent): void {
  if (!event.repeat) {
    return;
  }

  if (event.key === "Enter") {
    event.preventDefault();
  }

  if (event.key === "Escape") {
    event.stopPropagation();
  }
}

function onListKeydown(event: KeyboardEvent, close: () => void): void {
  stopRepeatedKey(event);

  if (event.key === "Escape" && !event.repeat) {
    event.stopPropagation();
    focusTrigger();
    close();
  }

  // Not cancelled: the browser moves on from the trigger. From the panel, last in the body, it would leave the page.
  if (event.key === "Tab") {
    focusTrigger();
    close();
  }
}

// Captured, so focus is on the trigger before the item's own handler runs.
function onListClick(event: MouseEvent, close: () => void): void {
  const item = event.target instanceof Element ? event.target.closest('[role="menuitem"]') : null;

  if (!item || item.matches(":disabled")) {
    return;
  }

  focusTrigger();
  close();
}
</script>

<style lang="scss" src="./vc-action-menu.scss"></style>
