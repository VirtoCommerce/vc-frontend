<template>
  <div
    class="vc-product-card"
    :class="[
      `vc-product-card--view-mode--${viewMode}`,
      {
        'vc-product-card--background': background,
        'vc-product-card--border': border,
        'vc-product-card--with-before-title': !!$slots['before-title'],
        'vc-product-card--with-stock': !!$slots.stock,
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

        <div v-if="$slots['before-title']" class="vc-product-card__before-title">
          <slot name="before-title" />
        </div>

        <slot />

        <div v-if="$slots.stock" class="vc-product-card__stock">
          <slot name="stock" />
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
   * in focus order.
   */
  media?: () => unknown;
  /**
   * The quick actions, with `VcProductActions` at the slot's root, rendered in the media box after `media`. A `list`
   * row that fills `before-title` or `stock` renders them in a cell of its own after the product's parts instead, so
   * focus reaches them after the add-to-cart. A move between the two places remounts them, and focus inside them goes
   * to the page body.
   */
  actions?: () => unknown;
  /**
   * The product's parts: title, vendor, properties, price, add-to-cart or a product button. `VcProductVendor` names
   * the vendor under the title; a maker line above it goes in `before-title`. A `VcProductImage`, `VcProductActions`
   * or `VcRadioButton` put here is moved into the media box on mount.
   */
  default?: () => unknown;
  /**
   * The line above the product name: the maker line (the vendor or the brand) and short badges beside it. Laid out
   * in the `grid` and `list` view modes. In the grid, fill it on every card of a row, empty where a card has nothing
   * to show, so the titles of the row stand on one line.
   */
  "before-title"?: () => unknown;
  /**
   * The product's stock. In the `grid` view mode it follows the add-to-cart block. In the `list` view mode it is a
   * cell of the row of its own between the product and the price in a card at least `containers.4xl` wide, and a
   * line under the product's name and vendor in a narrower one. Filling it changes the wide row: the properties go
   * under the name and the quick actions to the row's end.
   */
  stock?: () => unknown;
  /** Content under the card, e.g. the product's variations. */
  "expanded-content"?: () => unknown;
}>();

const media = useTemplateRef("media");
const content = useTemplateRef("content");

/**
 * A list row with a line above the title or a stock cell renders the `actions` slot after the product's parts, the
 * add-to-cart included; any other card renders it in the media box. A function, not a computed: the slots are not
 * reactive, so every render asks again.
 */
function isActionsAfterContent(): boolean {
  return props.viewMode === "list" && (!!slots["before-title"] || !!slots.stock);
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
  $withBeforeTitle: "";
  $withStock: "";
  $withBeforeTitleOnly: "";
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

  &--with-before-title {
    $withBeforeTitle: &;
  }

  &--with-stock {
    $withStock: &;
  }

  &--with-before-title:not(#{$withStock}) {
    $withBeforeTitleOnly: &;
  }

  &--view-mode--list:not(#{$withBeforeTitle}, #{$withStock}) {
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

    // The layouts for a row of fewer parts apply only to a row without a line above the title or a stock cell.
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

    // A row with a line above the title or a stock cell gets rows for them, and its actions follow __content in
    // __actions. Under containers.2xl the parts stack in __content beside the photo and the actions end the row under
    // the add-to-cart; from containers.2xl empty first and last rows keep the product's lines together mid-row.
    #{$list}#{$withBeforeTitle} &,
    #{$list}#{$withStock} & {
      @container (width < theme("containers.2xl")) {
        grid-template-areas:
          "media   content"
          "actions actions";
        grid-template-rows: 1fr min-content;
      }

      @container (min-width: theme("containers.2xl")) {
        grid-template-areas:
          "image .            price add-to-cart"
          "image before-title price add-to-cart"
          "image title        price add-to-cart"
          "image vendor       price add-to-cart"
          "image stock        price add-to-cart"
          "image actions      price add-to-cart"
          "image .            price add-to-cart";
        grid-template-rows: 1fr repeat(5, auto) 1fr;
        grid-template-columns: min-content 1fr min-content min-content;
      }

      @container (min-width: theme("containers.4xl")) {
        grid-template-areas:
          "image .            properties price add-to-cart"
          "image before-title properties price add-to-cart"
          "image title        properties price add-to-cart"
          "image vendor       properties price add-to-cart"
          "image actions      properties price add-to-cart"
          "image .            properties price add-to-cart";
        grid-template-rows: 1fr repeat(4, auto) 1fr;
        grid-template-columns: min-content 1fr min-content min-content min-content;
      }
    }

    #{$list}#{$withStock} & {
      @container (min-width: theme("containers.4xl")) {
        grid-template-areas:
          "image .            stock price add-to-cart actions"
          "image before-title stock price add-to-cart actions"
          "image title        stock price add-to-cart actions"
          "image vendor       stock price add-to-cart actions"
          "image properties   stock price add-to-cart actions"
          "image .            stock price add-to-cart actions";
        grid-template-columns: min-content 1fr repeat(4, min-content);
      }
    }

    // Without a stock cell the row ends with its actions from containers.2xl, after the add-to-cart, as a stock cell's
    // row does from containers.4xl.
    #{$list}#{$withBeforeTitleOnly} & {
      @container (min-width: theme("containers.2xl")) {
        grid-template-areas:
          "image .            price add-to-cart actions"
          "image before-title price add-to-cart actions"
          "image title        price add-to-cart actions"
          "image vendor       price add-to-cart actions"
          "image .            price add-to-cart actions";
        grid-template-rows: 1fr repeat(3, auto) 1fr;
        grid-template-columns: min-content 1fr repeat(3, min-content);
      }

      @container (min-width: theme("containers.4xl")) {
        grid-template-areas:
          "image .            properties price add-to-cart actions"
          "image before-title properties price add-to-cart actions"
          "image title        properties price add-to-cart actions"
          "image vendor       properties price add-to-cart actions"
          "image .            properties price add-to-cart actions";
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

    #{$list}#{$withBeforeTitle} &,
    #{$list}#{$withStock} & {
      @container (width < theme("containers.2xl")) {
        grid-area: content;
        grid-template-areas:
          "before-title"
          "title"
          "vendor"
          "stock"
          "price"
          "add-to-cart";

        @apply grid auto-rows-min min-w-0 items-center;
      }
    }
  }

  &__before-title {
    @apply flex items-center gap-1.5 min-w-0 text-xs font-bold text-neutral-950;

    #{$grid} & {
      @apply order-1 mb-1 min-h-[1.125rem];
    }

    #{$list} & {
      grid-area: before-title;

      @apply mb-1;
    }
  }

  &__stock {
    @apply flex flex-wrap items-center gap-x-1.5 gap-y-0.5;

    #{$grid} & {
      @apply order-7 mt-1;
    }

    #{$list} & {
      grid-area: stock;

      @apply mt-1;

      @container (min-width: theme("containers.4xl")) {
        @apply mt-0 ms-3 w-28;
      }
    }
  }

  // The actions of a row with a line above the title or a stock cell: under containers.2xl at the row's end under
  // the add-to-cart. From containers.2xl a row without a stock cell ends with them; a stock cell's row has them under
  // the product's lines, and from containers.4xl ends with them too.
  &__actions {
    grid-area: actions;

    @container (width < theme("containers.2xl")) {
      @apply justify-self-end;
    }

    @container (min-width: theme("containers.2xl")) {
      @apply mt-1;
    }

    #{$withStock} & {
      @container (min-width: theme("containers.4xl")) {
        @apply mt-0 ms-3;
      }
    }

    #{$withBeforeTitleOnly} & {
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
