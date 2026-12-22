<template>
  <!-- Each card says what its parts are; the heading only lines the columns up for the eye. -->
  <div class="category-products-head" data-test-id="products-list-head" aria-hidden="true">
    <span
      class="category-products-head__label category-products-head__label--product"
      data-test-id="products-list-head-label"
    >
      {{ $t("common.labels.product") }}
    </span>

    <span class="category-products-head__label" data-test-id="products-list-head-label">
      {{ $t("shared.catalog.product_list.availability") }}
    </span>

    <span
      class="category-products-head__label category-products-head__label--unit-price"
      data-test-id="products-list-head-label"
    >
      {{ $t("shared.catalog.product_list.unit_price") }}
    </span>

    <span
      class="category-products-head__label category-products-head__label--add-to-cart"
      data-test-id="products-list-head-label"
    >
      {{ $t("common.buttons.add_to_cart") }}
    </span>
  </div>
</template>

<style lang="scss">
// The column heading of the category's list. It stands over the list card's row as the card lays it out from
// containers.4xl (vc-product-card.vue): the card's 1px border and 1rem padding, the photo's cell, the product's free
// column, then the status, price, add-to-cart and actions cells, each 0.75rem after the one before.
.category-products-head {
  // Copies of the card's cell widths, which the kit keeps to itself; each names its source.
  // The photo's cell less the gap after it: `me-3 size-[5.375rem]` (vc-product-image.vue).
  --photo-width: 5.375rem;
  // `w-28` (vc-product-card.vue, `&__status`).
  --status-width: 7rem;
  // `w-[10.5rem]` (vc-product-price.vue).
  --price-width: 10.5rem;
  // `w-[10.625rem]` (vc-add-to-cart.vue, vc-quantity-stepper.vue, vc-product-button.vue).
  --add-to-cart-width: 10.625rem;
  // Two quick actions, the wishlist's and the compare's: the room every wide row keeps for them (product-card.vue).
  --actions-width: 3.5rem;

  grid-template-columns:
    var(--photo-width) minmax(0, 1fr) var(--status-width) var(--price-width) var(--add-to-cart-width)
    var(--actions-width);

  @apply hidden gap-x-3 border-x border-transparent px-4 text-xs font-bold;

  // The card is its own container, the listing's width less its border.
  @container (min-width: calc(theme("containers.4xl") + 2px)) {
    @apply grid;
  }

  &__label {
    @apply truncate;

    // Over the title, past the photo.
    &--product {
      @apply col-start-2;
    }

    &--unit-price {
      @apply text-end;
    }

    // Over the add-to-cart and the actions after it, ending where the row ends.
    &--add-to-cart {
      @apply col-span-2 text-end;
    }
  }
}
</style>
