<template>
  <div
    class="vc-product-card"
    :class="[
      `vc-product-card--view-mode--${viewMode}`,
      {
        'vc-product-card--background': background,
        'vc-product-card--border': border,
        'vc-product-card--with-eyebrow': hasEyebrow(),
        'vc-product-card--with-status': hasStatus(),
      },
    ]"
  >
    <div class="vc-product-card__wrapper">
      <div ref="media" class="vc-product-card__media">
        <slot name="media" />

        <slot v-if="!isActionsAfterContent()" name="actions" />
      </div>

      <div ref="content" class="vc-product-card__content">
        <div v-if="viewMode === 'grid'" class="vc-product-card__expander"></div>

        <div v-if="hasEyebrow()" class="vc-product-card__eyebrow">
          <slot name="eyebrow" />
        </div>

        <slot />

        <div v-if="hasStatus()" class="vc-product-card__status">
          <slot name="status" />
        </div>
      </div>

      <div v-if="$slots.actions && isActionsAfterContent()" class="vc-product-card__actions">
        <slot name="actions" />
      </div>
    </div>

    <slot name="expanded-content" />
  </div>
</template>

<script setup lang="ts">
import { useTemplateRef, onMounted } from "vue";
import { hasSlotContent } from "@/ui-kit/utilities";

export interface IProps {
  viewMode?: "grid" | "list" | "item";
  background?: boolean;
  border?: boolean;
}

const props = withDefaults(defineProps<IProps>(), {
  viewMode: "grid",
  background: true,
});

const slots = defineSlots<{
  /**
   * The product image, and the selection radio of an `item`. Quick actions put here come before the product's parts
   * in focus order. In a `list` row that fills `eyebrow` or `status`, quick actions put here or in the default
   * slot are drawn in the `actions` slot's cell from containers.2xl but still focused first: put them in `actions`.
   */
  media?: () => unknown;
  /**
   * The quick actions, with `VcProductActions` at the slot's root, rendered in the media box after `media`. A `list`
   * row that fills `eyebrow` or `status` renders them in a cell of its own after the product's parts instead, so
   * focus reaches them after the add-to-cart. A move between the two places remounts them, and focus inside them goes
   * to the page body.
   */
  actions?: () => unknown;
  /**
   * The product's parts: title, vendor, properties, price, add-to-cart or a product button. `VcProductVendor` names
   * the vendor under the title; a maker line above it goes in `eyebrow`. A `VcProductImage`, `VcProductActions`
   * or `VcRadioButton` put here is moved into the media box on mount.
   */
  default?: () => unknown;
  /**
   * The eyebrow, the short line above the product name: the maker line (the vendor or the brand) and short badges
   * beside it. Laid out in the `grid` and `list` view modes. In the grid, fill it on every card of a row, empty
   * where a card has nothing to show, so the titles of the row stand on one line. Elsewhere a slot that renders only
   * comments or blank text, such as content under a `v-if` that is off, does not fill it.
   */
  eyebrow?: () => unknown;
  /**
   * The product's status, such as its stock or a delivery date. Plain content, not an ARIA `status` live region. In
   * the `grid` view mode it follows the add-to-cart block. In the `list` view mode it is a cell of the row of its own
   * between the product and the price in a card at least `containers.4xl` wide, and a line under the product's name
   * and vendor in a narrower one. Filling it changes the wide row: the properties go under the name and the quick
   * actions to the row's end. A slot that renders only comments or blank text does not fill it.
   */
  status?: () => unknown;
  /** Content under the card, e.g. the product's variations. */
  "expanded-content"?: () => unknown;
}>();

const media = useTemplateRef("media");
const content = useTemplateRef("content");

/**
 * Whether the card fills the eyebrow. A slot that renders only comments or blank text does not, except in the grid,
 * where a passed slot holds its place even when empty. Functions, not computeds: the slots are not reactive, so every
 * render asks again.
 */
function hasEyebrow(): boolean {
  return props.viewMode === "grid" ? !!slots.eyebrow : hasSlotContent(slots.eyebrow?.());
}

/** Whether the card fills the status: a slot that renders only comments or blank text does not. */
function hasStatus(): boolean {
  return hasSlotContent(slots.status?.());
}

/**
 * A list row with a line above the title or a status cell renders the `actions` slot after the product's parts, the
 * add-to-cart included; any other card renders it in the media box.
 */
function isActionsAfterContent(): boolean {
  return props.viewMode === "list" && (hasEyebrow() || hasStatus());
}

onMounted(() => {
  if (content.value instanceof HTMLElement) {
    const elements = content.value.querySelectorAll(".vc-product-image, .vc-product-actions, .vc-radio-button");

    elements.forEach((element) => {
      if (element instanceof HTMLElement && media.value instanceof HTMLElement) {
        media.value?.appendChild(element);
      }
    });
  }
});
</script>

<style lang="scss" src="./vc-product-card.scss"></style>
