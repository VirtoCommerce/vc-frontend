<template>
  <div class="wishlist-product-item-skeleton">
    <div class="wishlist-product-item-skeleton__product">
      <div class="wishlist-product-item-skeleton__image"></div>

      <div class="wishlist-product-item-skeleton__name">
        <div class="wishlist-product-item-skeleton__line"></div>

        <div class="wishlist-product-item-skeleton__line wishlist-product-item-skeleton__line--three-fifths"></div>
      </div>
    </div>

    <div class="wishlist-product-item-skeleton__price">
      <div class="wishlist-product-item-skeleton__line wishlist-product-item-skeleton__line--three-fifths"></div>

      <div class="wishlist-product-item-skeleton__line wishlist-product-item-skeleton__line--four-fifths"></div>
    </div>

    <div class="wishlist-product-item-skeleton__add-to-cart">
      <div class="wishlist-product-item-skeleton__quantity">
        <div class="wishlist-product-item-skeleton__input"></div>

        <div class="wishlist-product-item-skeleton__button"></div>
      </div>

      <div class="wishlist-product-item-skeleton__stock"></div>
    </div>

    <div class="wishlist-product-item-skeleton__actions">
      <div class="wishlist-product-item-skeleton__action"></div>
    </div>
  </div>
</template>

<style lang="scss">
// Under lg the loading row is a card like the loaded line item there: the photo, and beside it the name, the price and
// the add-to-cart one under another. From lg it is a row of the list's table.
.wishlist-product-item-skeleton {
  @media (width < theme("screens.lg")) {
    @apply grid gap-3 p-3 rounded-[--vc-radius] border shadow-md bg-additional-50;

    grid-template-columns: min-content 1fr;
    grid-template-areas:
      "image name"
      "image price"
      "image add-to-cart";
  }

  @media (width >= theme("screens.lg")) {
    @apply flex items-center gap-x-8 px-6 pb-5 pt-3;
  }

  &__product {
    @apply contents;

    @media (width >= theme("screens.lg")) {
      @apply flex grow items-center;
    }
  }

  &__image {
    grid-area: image;

    @apply size-16 border border-neutral-100 bg-neutral-100;

    @media (width >= theme("screens.lg")) {
      @apply me-4;
    }
  }

  &__name {
    grid-area: name;

    @apply flex flex-col gap-1.5;

    @media (width >= theme("screens.lg")) {
      @apply grow;
    }
  }

  &__price {
    grid-area: price;

    @apply flex flex-col items-start gap-1.5;

    @media (width >= theme("screens.lg")) {
      @apply w-32 shrink-0;
    }
  }

  &__line {
    @apply h-4 bg-neutral-100;

    &--three-fifths {
      @apply w-3/5;
    }

    &--four-fifths {
      @apply w-4/5;
    }
  }

  &__add-to-cart {
    grid-area: add-to-cart;

    @apply flex flex-col justify-center gap-4;

    @media (width >= theme("screens.lg")) {
      @apply w-48 shrink-0;
    }
  }

  &__quantity {
    @apply flex;
  }

  &__input {
    @apply h-9 w-full flex-1 border border-e-0 border-neutral-100;
  }

  &__button {
    @apply w-2/5 bg-neutral-100;
  }

  &__stock {
    @apply h-5 w-2/5 bg-neutral-100;
  }

  &__actions {
    @apply hidden;

    @media (width >= theme("screens.lg")) {
      @apply block ms-auto shrink-0;
    }
  }

  &__action {
    @apply size-7 bg-neutral-100;
  }
}
</style>
