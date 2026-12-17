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

<style lang="scss">
.vc-product-card {
  $background: "";
  $grid: "";
  $list: "";
  $item: "";
  $withEyebrow: "";
  $withStatus: "";
  $withEyebrowOnly: "";
  $plainList: "";

  $hasActions: ":has(.vc-product-actions)";
  $hasVendor: ":has(.vc-product-vendor)";
  $hasProperties: ":has(.vc-product-properties)";
  $hasPrice: ":has(.vc-product-price:not(.vc-product-total))";
  $hasTotal: ":has(.vc-product-total)";
  $hasAddToCart: ":has(.vc-add-to-cart, .vc-variations-button)";

  $hasTitleOnly: ":has(.vc-product-title:only-child)";
  $hasTitleVendorOnly: ":has(.vc-product-vendor:first-child:nth-last-child(2)~.vc-product-title), &:has(.vc-product-title:first-child:nth-last-child(2)~.vc-product-vendor)";
  $hasTitlePriceOnly: ":has(.vc-product-price:first-child:nth-last-child(2)~.vc-product-title), &:has(.vc-product-title:first-child:nth-last-child(2)~.vc-product-price)";
  $hasTitleAddToCartOnly: ":has(.vc-add-to-cart:first-child:nth-last-child(2)~.vc-product-title), &:has(.vc-product-title:first-child:nth-last-child(2)~.vc-add-to-cart)";
  $hasTitleProductButtonOnly: ":has(.vc-product-title):has(.vc-product-button):not(#{$hasVendor}):not(#{$hasPrice}):not(#{$hasAddToCart}):not(#{$hasProperties}):not(#{$hasTotal})";

  --bg: var(--vc-product-card-bg-color, theme("colors.additional.50"));
  --radius: var(--vc-product-card-radius, var(--vc-radius, 0.5rem));

  @apply @container;

  &--view-mode {
    &--grid {
      $grid: &;
    }

    &--list {
      $list: &;
    }

    &--item {
      $item: &;
    }
  }

  &--with-eyebrow {
    $withEyebrow: &;
  }

  &--with-status {
    $withStatus: &;
  }

  &--with-eyebrow:not(#{$withStatus}) {
    $withEyebrowOnly: &;
  }

  &--view-mode--list:not(#{$withEyebrow}, #{$withStatus}) {
    $plainList: &;
  }

  &--background {
    $background: &;

    @apply bg-[--bg];
  }

  &--border {
    @apply rounded-[--radius] border border-neutral-100 shadow-md;

    &:hover {
      @apply shadow-lg;
    }
  }

  &__wrapper {
    @apply relative h-full;

    #{$background}#{$grid} & {
      @apply p-5;

      @container (min-width: theme("containers.xs")) {
        @apply p-6;
      }
    }

    #{$background}#{$list} & {
      @apply p-3;

      @container (min-width: theme("containers.2xl")) {
        @apply p-4;
      }
    }

    #{$background}#{$item} & {
      @apply p-3;

      @container (min-width: theme("containers.2xl")) {
        @apply p-4;
      }
    }

    #{$grid} & {
      @apply flex flex-col items-stretch;
    }

    #{$list} & {
      @apply grid items-center;

      @container (width < theme("containers.2xl")) {
        grid-template-areas:
          "media title"
          "media vendor"
          "media price"
          "media add-to-cart";
        grid-auto-rows: min-content min-content min-content min-content;
        grid-auto-columns: min-content 1fr;
      }

      @container (min-width: theme("containers.2xl")) {
        grid-template-areas:
          "image title price add-to-cart"
          "image vendor price add-to-cart"
          "image actions price add-to-cart";
        grid-auto-rows: 1fr min-content 1fr;
        grid-auto-columns: min-content 1fr min-content min-content;

        &:not(#{$hasActions}):not(#{$hasVendor}) {
          grid-auto-rows: 1fr min-content min-content;
        }

        &#{$hasVendor}:not(#{$hasActions}) {
          grid-auto-rows: 1fr 1fr min-content;
        }
      }

      @container (min-width: theme("containers.4xl")) {
        grid-template-areas:
          "image title properties price add-to-cart"
          "image vendor properties price add-to-cart"
          "image actions properties price add-to-cart";
        grid-auto-columns: min-content 1fr min-content min-content min-content;
      }
    }

    // The layouts for a row of fewer parts apply only to a row without a line above the title or a status cell.
    #{$plainList} & {
      @container (width < theme("containers.2xl")) {
        &#{$hasTitleOnly} {
          grid-template-areas: "media title";
          grid-auto-rows: 1fr;
        }

        &#{$hasTitleVendorOnly} {
          grid-template-areas:
            "media title"
            "media vendor";
          grid-auto-rows: 1fr 1fr;
        }

        &#{$hasTitlePriceOnly} {
          grid-template-areas:
            "media title"
            "media price";
          grid-auto-rows: 1fr 1fr;
        }

        &#{$hasTitleAddToCartOnly},
        &#{$hasTitleProductButtonOnly} {
          grid-template-areas:
            "media title"
            "media add-to-cart";
          grid-auto-rows: min-content min-content;
        }
      }
    }

    // A row with a line above the title or a status cell gets rows for them, and its actions follow __content in
    // __actions. Under containers.2xl the parts stack in __content beside the photo and the actions end the row under
    // the add-to-cart; from containers.2xl empty first and last rows keep the product's lines together mid-row.
    #{$list}#{$withEyebrow} &,
    #{$list}#{$withStatus} & {
      @container (width < theme("containers.2xl")) {
        grid-template-areas:
          "media   content"
          "actions actions";
        grid-template-rows: 1fr min-content;
      }

      @container (min-width: theme("containers.2xl")) {
        grid-template-areas:
          "image .       price add-to-cart"
          "image eyebrow price add-to-cart"
          "image title   price add-to-cart"
          "image vendor  price add-to-cart"
          "image status  price add-to-cart"
          "image actions price add-to-cart"
          "image .       price add-to-cart";
        grid-template-rows: 1fr repeat(5, auto) 1fr;
        grid-template-columns: min-content 1fr min-content min-content;
      }

      @container (min-width: theme("containers.4xl")) {
        grid-template-rows: 1fr repeat(4, auto) 1fr;
      }
    }

    #{$list}#{$withStatus} & {
      @container (min-width: theme("containers.4xl")) {
        grid-template-areas:
          "image .          status price add-to-cart actions"
          "image eyebrow    status price add-to-cart actions"
          "image title      status price add-to-cart actions"
          "image vendor     status price add-to-cart actions"
          "image properties status price add-to-cart actions"
          "image .          status price add-to-cart actions";
        grid-template-columns: min-content 1fr repeat(4, min-content);
      }
    }

    // Without a status cell the row ends with its actions from containers.2xl, after the add-to-cart, as a status
    // cell's row does from containers.4xl.
    #{$list}#{$withEyebrowOnly} & {
      @container (min-width: theme("containers.2xl")) {
        grid-template-areas:
          "image .       price add-to-cart actions"
          "image eyebrow price add-to-cart actions"
          "image title   price add-to-cart actions"
          "image vendor  price add-to-cart actions"
          "image .       price add-to-cart actions";
        grid-template-rows: 1fr repeat(3, auto) 1fr;
        grid-template-columns: min-content 1fr repeat(3, min-content);
      }

      @container (min-width: theme("containers.4xl")) {
        grid-template-areas:
          "image .       properties price add-to-cart actions"
          "image eyebrow properties price add-to-cart actions"
          "image title   properties price add-to-cart actions"
          "image vendor  properties price add-to-cart actions"
          "image .       properties price add-to-cart actions";
        grid-template-columns: min-content 1fr repeat(4, min-content);
      }
    }

    #{$item} & {
      @apply grid items-center;

      @container (width < theme("containers.2xl")) {
        grid-template-areas:
          "media title title"
          "media vendor vendor"
          "media properties properties"
          "media price price"
          "media add-to-cart total";
        grid-auto-rows: repeat(5, min-content);
        grid-auto-columns: min-content min-content 1fr;

        &#{$hasTitleOnly} {
          grid-auto-rows: 1fr min-content min-content min-content min-content;
        }

        &#{$hasTitleVendorOnly} {
          grid-auto-rows: 1fr 1fr min-content min-content min-content;
        }

        &#{$hasTitlePriceOnly} {
          grid-auto-rows: 1fr min-content min-content min-content min-content;
        }

        &#{$hasTitleAddToCartOnly} {
          grid-auto-rows: min-content min-content min-content min-content min-content;
        }
      }

      @container (min-width: theme("containers.2xl")) {
        grid-template-areas:
          "select image title properties price add-to-cart total"
          "select image vendor properties price add-to-cart total"
          ". . . properties . . .";
        grid-auto-rows: 2rem 2rem min-content;
        grid-auto-columns: min-content min-content 1fr min-content min-content min-content min-content;

        &:not(#{$hasVendor}) {
          grid-auto-rows: 4rem min-content min-content;
        }
      }

      @container (min-width: theme("containers.3xl")) {
        grid-template-areas:
          "select image title properties price add-to-cart total"
          "select image vendor properties price add-to-cart total"
          ". . . properties . . .";
        grid-auto-columns: min-content min-content 1fr min-content min-content min-content min-content;
      }
    }
  }

  &__media {
    grid-area: media;

    @apply relative;

    #{$grid} & {
      @apply order-1;
    }

    #{$list} & {
      @apply flex flex-col me-3 self-start items-center;

      @container (min-width: theme("containers.2xl")) {
        @apply contents;
      }
    }

    #{$item} & {
      @apply flex flex-col me-3 self-start items-center;

      @container (min-width: theme("containers.2xl")) {
        @apply contents;
      }
    }

    &:empty {
      @apply hidden;
    }
  }

  &__content {
    @apply contents;

    #{$list}#{$withEyebrow} &,
    #{$list}#{$withStatus} & {
      @container (width < theme("containers.2xl")) {
        grid-area: content;
        grid-template-areas:
          "eyebrow"
          "title"
          "vendor"
          "status"
          "price"
          "add-to-cart";

        @apply grid auto-rows-min min-w-0 items-center;
      }
    }
  }

  &__eyebrow {
    @apply flex items-center gap-1.5 min-w-0 text-xs font-bold text-neutral-950;

    #{$grid} & {
      @apply order-1 mb-1 min-h-[1.125rem];
    }

    #{$list} & {
      grid-area: eyebrow;

      @apply mb-1;
    }
  }

  &__status {
    @apply flex flex-wrap items-center gap-x-1.5 gap-y-0.5;

    #{$grid} & {
      @apply order-7 mt-1;
    }

    #{$list} & {
      grid-area: status;

      @apply mt-1;

      @container (min-width: theme("containers.4xl")) {
        @apply mt-0 ms-3 w-28;
      }
    }
  }

  // The actions of a row with a line above the title or a status cell: under containers.2xl at the row's end under
  // the add-to-cart. From containers.2xl a row without a status cell ends with them; a status cell's row has them
  // under the product's lines, and from containers.4xl ends with them too.
  &__actions {
    grid-area: actions;

    @container (width < theme("containers.2xl")) {
      @apply justify-self-end;
    }

    @container (min-width: theme("containers.2xl")) {
      @apply mt-1;
    }

    #{$withStatus} & {
      @container (min-width: theme("containers.4xl")) {
        @apply mt-0 ms-3;
      }
    }

    #{$withEyebrowOnly} & {
      @container (min-width: theme("containers.2xl")) {
        @apply mt-0 ms-3;
      }
    }
  }

  &__expander {
    @apply grow order-5;
  }
}
</style>
