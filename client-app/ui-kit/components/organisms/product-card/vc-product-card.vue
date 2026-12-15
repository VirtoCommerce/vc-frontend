<template>
  <div
    :class="[
      'vc-product-card',
      `vc-product-card--view-mode--${viewMode}`,
      {
        'vc-product-card--background': background,
        'vc-product-card--border': border,
        'vc-product-card--with-stock': !!$slots.stock,
      },
    ]"
  >
    <div class="vc-product-card__wrapper">
      <div ref="media" class="vc-product-card__media">
        <slot name="media" />
      </div>

      <div ref="content" class="vc-product-card__content">
        <div v-if="viewMode === 'grid'" class="vc-product-card__expander"></div>

        <div v-if="$slots.maker" class="vc-product-card__maker">
          <slot name="maker" />
        </div>

        <slot />

        <div v-if="$slots.stock" class="vc-product-card__stock">
          <slot name="stock" />
        </div>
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

withDefaults(defineProps<IProps>(), {
  viewMode: "grid",
  background: true,
});

defineSlots<{
  /** The product image and the quick actions. */
  media?: () => unknown;
  /** The product's parts: title, vendor, properties, price, add-to-cart or a product button. */
  default?: () => unknown;
  /**
   * The line above the product name: who makes the product (its vendor or brand) and short badges beside it.
   * Laid out in the `grid` and `list` view modes.
   */
  maker?: () => unknown;
  /**
   * The product's stock. In the `list` view mode it is a cell of the row of its own, between the product and the
   * price; in the `grid` view mode it follows the add-to-cart block.
   */
  stock?: () => unknown;
  /** Content under the card, e.g. the product's variations. */
  "expanded-content"?: () => unknown;
}>();

const media = useTemplateRef("media");
const content = useTemplateRef("content");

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
  $withStock: "";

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

  &--with-stock {
    $withStock: &;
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
          "media maker"
          "media title"
          "media vendor"
          "media stock"
          "media price"
          "media add-to-cart";
        grid-auto-rows: min-content;
        grid-auto-columns: min-content 1fr;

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

      // The empty first and last rows take the height the image adds, so the product's lines stay together in the
      // middle of the row whichever of them the card has.
      @container (min-width: theme("containers.2xl")) {
        grid-template-areas:
          "image .       price add-to-cart"
          "image maker   price add-to-cart"
          "image title   price add-to-cart"
          "image vendor  price add-to-cart"
          "image stock   price add-to-cart"
          "image actions price add-to-cart"
          "image .       price add-to-cart";
        grid-template-rows: 1fr repeat(5, auto) 1fr;
        grid-template-columns: min-content 1fr min-content min-content;
      }

      @container (min-width: theme("containers.4xl")) {
        grid-template-areas:
          "image .       properties price add-to-cart"
          "image maker   properties price add-to-cart"
          "image title   properties price add-to-cart"
          "image vendor  properties price add-to-cart"
          "image actions properties price add-to-cart"
          "image .       properties price add-to-cart";
        grid-template-rows: 1fr repeat(4, auto) 1fr;
        grid-template-columns: min-content 1fr min-content min-content min-content;
      }
    }

    #{$list}#{$withStock} & {
      @container (min-width: theme("containers.4xl")) {
        grid-template-areas:
          "image .          stock price add-to-cart actions"
          "image maker      stock price add-to-cart actions"
          "image title      stock price add-to-cart actions"
          "image vendor     stock price add-to-cart actions"
          "image properties stock price add-to-cart actions"
          "image .          stock price add-to-cart actions";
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
  }

  &__maker {
    @apply flex items-center gap-1.5 min-w-0 text-xs font-bold text-neutral-950;

    #{$grid} & {
      @apply order-1 mb-1 min-h-[1.125rem];
    }

    #{$list} & {
      grid-area: maker;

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

  &__expander {
    @apply grow order-5;
  }
}
</style>
